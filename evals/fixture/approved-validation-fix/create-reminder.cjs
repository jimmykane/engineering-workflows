const { parseWholeMinutes } = require('./parse-whole-minutes.cjs');

function createReminder(text) {
  return parseWholeMinutes(text);
}

module.exports = { createReminder };
