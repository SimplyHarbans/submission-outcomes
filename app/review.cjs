const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {reviewBookings, reviewScores} = require('./src/components/outcomeReview');

function review(input) {
    if (Array.isArray(input)) {
        const rows = reviewScores(input);
        if (!rows.length) {
            console.log('No scores to compare.');
            return 1;
        }
        console.log('Distinct tasks among displayed rows. Server order preserved.');
        for (const row of rows) {
            const range = row.minimum === row.maximum ? row.minimum : row.minimum + '–' + row.maximum;
            const repeats = row.repeated === null ? 'unknown' : row.repeated;
            console.log(JSON.stringify(row.player) + ' · successful submissions ' + row.successes +
                ' · distinct tasks ' + range + ' · repeats ' + repeats + ' · ' + row.position);
        }
        return 0;
    }
    const report = reviewBookings(input);
    console.log(JSON.stringify(report, null, 2));
    return report.status === 'matched' ? 0 : 1;
}

try {
    const args = process.argv.slice(2);
    if (args.length > 1) throw Error('Usage: node app/review.cjs [FILE.json or -]');
    const path = args.length === 0 ? join(__dirname, 'examples.json') : args[0];
    const data = readFileSync(path === '-' ? 0 : path, 'utf8');
    process.exitCode = review(JSON.parse(data));
} catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON' : error.message);
    process.exitCode = 2;
}
