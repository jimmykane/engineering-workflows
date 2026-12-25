function parseWholeMinutes(text) {
  const minutes = Number(text);
  return /^\d+$/.test(text) && minutes >= 1 && minutes <= 120 ? minutes : null;
}

module.exports = { parseWholeMinutes };
