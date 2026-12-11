const {test} = require('node:test');
const assert = require('node:assert/strict');
const {reviewScores, reviewBookings} = require('./src/components/outcomeReview');
const players = require('./examples.json');

test('the submission leader trails by distinct completions and an unknown row could tie', () => {
    const snapshot = JSON.stringify(players);
    const [bo, ari, kai] = reviewScores(players);
    assert.deepEqual([bo.minimum, bo.maximum, bo.repeated, bo.position], [2, 2, 2, 'behind']);
    assert.deepEqual([ari.minimum, ari.maximum, ari.position], [3, 3, 'leads or ties']);
    assert.deepEqual([kai.minimum, kai.maximum, kai.repeated, kai.position], [1, 3, null, 'could lead or tie']);
    assert.equal(JSON.stringify(players), snapshot);
});

test('all assignments within uncertain bounds agree with the reported ranking limits', () => {
    const candidates = Array.from({length: 5}, (_, count) => ({
        userName: 'x', successCount: count, tasks: Array(count).fill('Paths')
    }));
    candidates.push(...players.slice(0, 2));
    for (const a of candidates) for (const b of candidates) for (const c of candidates) {
        const rows = reviewScores([a, b, c]);
        const possible = rows.map(() => new Set());
        for (let i = rows[0].minimum; i <= rows[0].maximum; i++) {
            for (let j = rows[1].minimum; j <= rows[1].maximum; j++) {
                for (let k = rows[2].minimum; k <= rows[2].maximum; k++) {
                    const best = Math.max(i, j, k);
                    [i, j, k].forEach((n, index) => possible[index].add(n === best));
                }
            }
        }
        rows.forEach(({position}, index) => {
            const options = possible[index];
            assert.equal(position, options.size === 2 ? 'could lead or tie' :
                options.has(true) ? 'leads or ties' : 'behind');
        });
    }
});

test('empty scores, zero and malformed optional evidence stay separate', () => {
    assert.deepEqual(reviewScores([]), []);
    const [zero] = reviewScores([{userName: 'A', tasks: [], successCount: 0}]);
    assert.deepEqual([zero.minimum, zero.maximum], [0, 0]);
    assert.throws(() => reviewScores([{...players[0], taskIds: ['a']}]), TypeError);
});

function pilot() {
    const keys = {request_id: 'R-101', booking_id: 'B1'};
    return {
        schema: 'timbre.pilot.v1',
        bookings: [keys],
        events: ['receipt_recovered', 'retry_replayed', 'booked', 'invoice_exported']
            .map(type => ({...keys, type}))
    };
}

test('receipts and retries describe the same booking. Invoice events are outside the count', () => {
    const report = reviewBookings(pilot());
    assert.equal(report.status, 'matched');
    assert.equal(report.activity, 3);
    assert.equal(report.distinctBookings, 1);
    assert.deepEqual(report.counts, {booked: 1, receipt_recovered: 1, retry_replayed: 1});
});

test('a second unrelated booking is a second distinct outcome', () => {
    const data = pilot();
    const keys = {request_id: 'R-102', booking_id: 'B2'};
    data.bookings.push(keys);
    data.events.push({...keys, type: 'booked'});
    assert.equal(reviewBookings(data).distinctBookings, 2);
});

test('missing, contradictory or duplicated identity evidence blocks a definitive total', () => {
    for (const change of [
        data => { delete data.events[0].booking_id; },
        data => { data.events[1].request_id = 'R-999'; },
        data => { data.events[2].booking_id = 'B2'; },
        data => { data.events.splice(2, 1); },
        data => data.events.push({...data.events[2]}),
        data => data.bookings.push({...data.bookings[0]}),
        data => data.bookings.push({...data.bookings[0], booking_id: 'B2'}),
        data => { data.bookings[0].booking_id = ' B1'; },
        data => { data.bookings = []; }
    ]) {
        const data = pilot();
        change(data);
        const report = reviewBookings(data);
        assert.equal(report.status, 'review');
        assert.equal(report.distinctBookings, null);
        assert.ok(report.issues.length);
    }
});

test('empty reports do not establish a match and invalid shapes do not establish zero', () => {
    const data = {schema: 'timbre.pilot.v1', bookings: [], events: []};
    assert.equal(reviewBookings(data).status, 'no booking evidence');
    assert.equal(reviewBookings(data).distinctBookings, null);
    for (const bad of [null, {}, {...data, schema: 'v2'}, {...data, events: [null]}]) {
        assert.throws(() => reviewBookings(bad), TypeError);
    }
});

test('a missing reply keeps the total uncertain until matching recovery evidence arrives', () => {
    const data = pilot();
    data.events.unshift({request_id: 'R-101', type: 'response_lost'});
    assert.equal(reviewBookings(data).distinctBookings, 1);
    data.events.push({request_id: 'R-102', type: 'response_lost'});
    assert.equal(reviewBookings(data).distinctBookings, null);
    assert.equal(reviewBookings(data).status, 'review');
});
