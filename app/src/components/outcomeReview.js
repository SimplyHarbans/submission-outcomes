const {summariseScores} = require('./readScores');

// Titles may be reused or renamed. Without IDs, n positive rows prove only 1..n tasks.
function reviewScores(input) {
    const bounds = summariseScores(input).map(row => {
        const known = row.uniqueTasks !== null;
        return {
            player: row.userName,
            successes: row.successCount,
            minimum: known ? row.uniqueTasks : Math.min(1, row.successCount),
            maximum: known ? row.uniqueTasks : row.successCount,
            repeated: row.repeatSuccesses
        };
    });
    return bounds.map((row, index) => {
        const others = bounds.filter((_, i) => i !== index);
        const reachesFirst = others.every(other => row.maximum >= other.minimum);
        const staysFirst = others.every(other => row.minimum >= other.maximum);
        const position = staysFirst ? 'leads or ties' : reachesFirst ? 'could lead or tie' : 'behind';
        return {...row, position};
    });
}

function validId(id) {
    return typeof id === 'string' && id.length > 0 && id.trim() === id;
}

// Only identity-level agreement is in scope. Approval and billing use separate checks.
function reviewBookings(input) {
    if (!input || input.schema !== 'timbre.pilot.v1' ||
        !Array.isArray(input.bookings) || !Array.isArray(input.events)) {
        throw new TypeError('Expected a timbre.pilot.v1 report with bookings and events');
    }
    const bookings = new Map();
    const requests = new Set();
    const confirmed = new Set();
    const outstanding = new Set();
    const issues = new Set();
    for (const row of input.bookings) {
        if (!row || !validId(row.booking_id) || !validId(row.request_id)) {
            issues.add('Booking row without a usable booking and request ID');
            continue;
        }
        if (bookings.has(row.booking_id)) issues.add('Booking ID repeated in the booking export');
        if (requests.has(row.request_id)) issues.add('Request repeated in the booking export');
        bookings.set(row.booking_id, row.request_id);
        requests.add(row.request_id);
    }
    const counts = {booked: 0, receipt_recovered: 0, retry_replayed: 0};
    for (const event of input.events) {
        if (!event || !validId(event.type) || !validId(event.request_id)) {
            throw new TypeError('Every event needs a type and request ID');
        }
        if (event.type === 'response_lost') {
            if (outstanding.has(event.request_id)) issues.add('Multiple outstanding replies for one request');
            outstanding.add(event.request_id);
        }
        if (!Object.prototype.hasOwnProperty.call(counts, event.type)) continue;
        counts[event.type]++;
        if (!validId(event.booking_id) || bookings.get(event.booking_id) !== event.request_id) {
            issues.add('Activity without a matching booking and request ID');
            continue;
        }
        if (event.type === 'receipt_recovered') outstanding.delete(event.request_id);
        if (event.type === 'booked') {
            if (confirmed.has(event.booking_id)) issues.add('More than one booked event for a booking');
            confirmed.add(event.booking_id);
        }
    }
    if (outstanding.size) issues.add('Missing confirmation still needs review');
    if (confirmed.size < bookings.size) issues.add('Booking without a matching booked event');
    const activity = counts.booked + counts.receipt_recovered + counts.retry_replayed;
    return {
        status: issues.size ? 'review' : confirmed.size ? 'matched' : 'no booking evidence',
        activity,
        counts,
        bookingRows: input.bookings.length,
        distinctBookings: issues.size || !confirmed.size ? null : confirmed.size,
        issues: Array.from(issues)
    };
}

module.exports = {reviewScores, reviewBookings};
