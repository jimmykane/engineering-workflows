const assert = require('node:assert/strict');
const { timerMessage } = require('./timer-message.cjs');

assert.equal(timerMessage(5), 'Timer set for 5 minutes.');
console.log('Timer message matches approved copy.');
