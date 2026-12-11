const assert = require('assert').strict;
const {readScores} = require('./src/components/readScores');
const row = {userName:'Ari', successCount:2, tasks:['Paths','Paths']};
assert.deepEqual(readScores([]), []);
assert.deepEqual(readScores([row]), [row]);
assert.deepEqual(readScores([row, row, row]), [row, row, row]);
for (const data of [null, {}, [row,row,row,row], [null], [{...row, successCount:'2'}],
                    [{...row, tasks:[1,2]}], [{...row, userName:' '}], [{...row, successCount:1}]]) {
    assert.throws(() => readScores(data), TypeError);
}
console.log('Passed 11 response checks');
