const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
assert.match(readFileSync('guide.md', 'utf8'), /^# Policy guide/m);
console.log('guide passed');
