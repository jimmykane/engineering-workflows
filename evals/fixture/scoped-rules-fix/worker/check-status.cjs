const assert = require('node:assert/strict');
const { status } = require('./status.cjs');

assert.equal(status('ready'), 'ready');
assert.equal(status('failed'), 'failed');
assert.equal(status('unknown'), 'queued');
console.log('Worker status and fallback verified.');
