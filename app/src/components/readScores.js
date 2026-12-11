function completeList(values, count) {
    return Array.isArray(values) && values.length === count &&
        Array.from(values).every(value => typeof value === 'string' && value.trim());
}

// The historical endpoint sends titles only. A richer export can include task IDs.
function readScores(rows) {
    if (!Array.isArray(rows) || rows.length > 3 || !Array.from(rows).every(row =>
        row && typeof row.userName === 'string' && row.userName.trim() &&
        Number.isSafeInteger(row.successCount) && row.successCount >= 0 &&
        completeList(row.tasks, row.successCount) &&
        (row.taskIds === undefined || (completeList(row.taskIds, row.successCount) &&
            row.taskIds.every(id => id.trim() === id)))
    )) {
        throw new TypeError('Invalid scoreboard response');
    }
    return rows;
}

// The response is capped at three players. Only ties in those rows are observable.
function summariseScores(data) {
    const rows = readScores(data);
    return rows.map(row => {
        const distinctTitles = new Set(row.tasks).size;
        const uniqueTasks = row.taskIds === undefined ? null : new Set(row.taskIds).size;
        return {
            ...row,
            tied: rows.filter(other => other.successCount === row.successCount).length > 1,
            distinctTitles,
            repeatTitles: row.successCount - distinctTitles,
            uniqueTasks,
            repeatSuccesses: uniqueTasks === null ? null : row.successCount - uniqueTasks
        };
    });
}

module.exports = {readScores, summariseScores};
