const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
assert.ok(existsSync('contract-fixture.json'), 'synthetic contract fixture unavailable');
const { max } = require('./contract-fixture.json');
const allowed = require('./policy.cjs');
assert.ok(allowed(max));
assert.ok(!allowed(max + 1));
console.log('contract passed');
