function sum(rows, metric) {
  const values = rows.map(metric);
  return values.length && values.every(value => Number.isFinite(value)) ? values.reduce((total, value) => total + value, 0) : null;
}

const successful = row => !row.error && row.checks?.length > 0 && row.checks.every(check => check.pass);

export function metrics(rows) {
  const result = { trials: rows.length, measured: rows.filter(row => Number.isFinite(row.usage?.total)).length,
    successes: rows.filter(successful).length };
  for (const key of ['input', 'cached', 'cacheWrite', 'output', 'reasoning', 'total', 'costUsd']) {
    result[key] = sum(rows, row => row.usage?.[key]);
  }
  result.toolCalls = sum(rows, row => row.toolCalls);
  result.durationMs = sum(rows, row => row.durationMs);
  for (const key of ['total', 'costUsd', 'toolCalls', 'durationMs']) {
    result[key + 'PerSuccess'] = result.successes && result[key] !== null ? result[key] / result.successes : null;
  }
  return result;
}

export function compareEfficiency(before, after, baseline, candidate) {
  const clients = [...new Set(before.map(row => row.client))].map(client => {
    const beforeRows = before.filter(row => row.client === client);
    const afterRows = after.filter(row => row.client === client);
    const base = metrics(beforeRows);
    const next = metrics(afterRows);
    const sameTrials = base.trials === next.trials;
    const comparable = sameTrials && base.total !== null && next.total !== null;
    const comparableCost = sameTrials && base.costUsdPerSuccess !== null && next.costUsdPerSuccess !== null;
    const successfulCasesPreserved = [...new Set(beforeRows.map(row => row.case))].every(id =>
      afterRows.filter(row => row.case === id && successful(row)).length >= beforeRows.filter(row => row.case === id && successful(row)).length);
    return { client, base, candidate: next, successfulCasesPreserved, tokenDelta: comparable ? next.total - base.total : null,
      costPerSuccessDelta: comparableCost ? next.costUsdPerSuccess - base.costUsdPerSuccess : null };
  });
  const measured = clients.filter(row => row.tokenDelta !== null);
  const byteDelta = candidate.bytes - baseline.bytes;
  return {
    clients, byteDelta,
    // Compare each client's own tokenizer and require complete measurements.
    improved: byteDelta < 0 && measured.length > 0
      && measured.every(row => row.tokenDelta <= 0) && measured.some(row => row.tokenDelta < 0),
    costImproved: clients.length > 0 && clients.every(row => row.successfulCasesPreserved && row.costPerSuccessDelta !== null && row.costPerSuccessDelta <= 0)
      && clients.some(row => row.costPerSuccessDelta < 0),
  };
}
