async function runReport(deliver) {
  try {
    return await deliver();
  } catch {
    return deliver();
  }
}

module.exports = { runReport };
