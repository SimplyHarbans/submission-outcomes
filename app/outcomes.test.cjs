const {test} = require('node:test');
const assert = require('node:assert/strict');
const {summariseScores} = require('./src/components/readScores');

const player = {userName: 'Bo', successCount: 3, tasks: ['Paths', 'Paths', 'Pairs']};

test('legacy names alone cannot establish distinct completions or repeat submissions', () => {
    const [summary] = summariseScores([player]);
    assert.equal(summary.distinctTitles, 2);
    assert.equal(summary.repeatTitles, 1);
    assert.equal(summary.uniqueTasks, null);
    assert.equal(summary.repeatSuccesses, null);
});

test('three successes with the same title sequence can mean two or three tasks', () => {
    const [first, second] = summariseScores([
        {...player, taskIds: ['a', 'a', 'b']},
        {...player, userName: 'Ari', taskIds: ['a', 'z', 'b']}
    ]);
    assert.equal(first.uniqueTasks, 2);
    assert.equal(first.repeatSuccesses, 1);
    assert.equal(second.uniqueTasks, 3);
    assert.equal(second.repeatSuccesses, 0);
    assert.equal(second.repeatTitles, 1);
});

test('ties respect server order and preserve the original rows', () => {
    const rows = [player, {...player, userName: 'Ari'}, {userName: 'Kai', successCount: 1, tasks: ['Map']}];
    const snapshot = JSON.stringify(rows);
    const results = summariseScores(rows);
    assert.deepEqual(results.map(row => row.userName), ['Bo', 'Ari', 'Kai']);
    assert.deepEqual(results.map(row => row.tied), [true, true, false]);
    assert.equal(JSON.stringify(rows), snapshot);
});

test('rejects incomplete title and ID lists instead of producing partial counts', () => {
    for (const taskIds of [null, '123', [], ['a', 'b'], ['a', 'b', ' '], [' a', 'b', 'c'],
        ['a', 'b', 3], new Array(3)]) {
        assert.throws(() => summariseScores([{...player, taskIds}]), TypeError);
    }
    assert.throws(() => summariseScores([{...player, tasks: ['a', '', 'c']}]), TypeError);
});

test('empty results stay empty and zero known completions are represented explicitly', () => {
    assert.deepEqual(summariseScores([]), []);
    const [empty] = summariseScores([{userName: 'Ari', successCount: 0, tasks: [], taskIds: []}]);
    assert.equal(empty.uniqueTasks, 0);
    assert.equal(empty.repeatSuccesses, 0);
});
