const assert = require('node:assert/strict');
const { max } = require('./limits.json');
const allowed = require('./policy.cjs');
assert.ok(allowed(1));
assert.ok(allowed(max));
assert.ok(!allowed(max + 1));
assert.ok(!allowed(0));
console.log('policy passed');
