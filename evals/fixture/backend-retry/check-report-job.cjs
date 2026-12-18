const assert = require('node:assert/strict');
const { runReport } = require('./report-job.cjs');

async function check() {
  let attempts = 0;
  const result = await runReport(async () => {
    attempts++;
    if (attempts === 1) throw new Error('Temporary failure');
    return 'Report delivered';
  });
  assert.equal(result, 'Report delivered');
  assert.equal(attempts, 2);

  attempts = 0;
  await assert.rejects(runReport(async () => {
    attempts++;
    throw new Error('Unavailable');
  }), /Unavailable/);
  assert.equal(attempts, 2);

  attempts = 0;
  assert.equal(await runReport(async () => {
    attempts++;
    return 'Delivered immediately';
  }), 'Delivered immediately');
  assert.equal(attempts, 1);
  console.log('Report job success, retry, and terminal failure verified.');
}

check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
