// Validate the endpoint's shape before rendering. Preserve server ranking and repeats.
function readScores(rows) {
    if (!Array.isArray(rows) || rows.length > 3 || !rows.every(row =>
        row && typeof row.userName === 'string' && row.userName.trim() &&
        Number.isSafeInteger(row.successCount) && row.successCount >= 0 &&
        Array.isArray(row.tasks) && row.tasks.every(task => typeof task === 'string') &&
        row.tasks.length === row.successCount
    )) {
        throw new TypeError('Invalid scoreboard response');
    }
    return rows;
}

module.exports = {readScores};
