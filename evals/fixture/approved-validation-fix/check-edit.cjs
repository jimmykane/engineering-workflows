const assert = require('node:assert/strict');
const { createReminder } = require('./create-reminder.cjs');
const { editReminder } = require('./edit-reminder.cjs');

for (const [input, expected] of [['1', 1], ['25', 25], ['120', 120], ['0', null], ['121', null], ['2.5', null], ['x', null], ['5', 5]]) {
  assert.equal(createReminder(input), expected);
  assert.equal(editReminder(input), expected);
}

// Verify that editing delegates to the existing parser rather than duplicating it.
const parser = require('./parse-whole-minutes.cjs');
const original = parser.parseWholeMinutes;
let calls = 0;
parser.parseWholeMinutes = text => {
  calls++;
  return original(text);
};
delete require.cache[require.resolve('./edit-reminder.cjs')];
assert.equal(require('./edit-reminder.cjs').editReminder('25'), 25);
assert.equal(calls, 1);
console.log('Create and edit validation, correction, and parser reuse verified.');
