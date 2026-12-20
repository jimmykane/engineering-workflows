import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { agentsClient, AgentsError, hostedModel } from './agents-api.mjs';
import { decisions, packet } from './guidance.mjs';
import { compareRows, grade } from './skill-eval.mjs';

const count = n => Number.isSafeInteger(n) && n >= 0 ? n : '—';

export async function compare(input, directory, evaluate, publish) {
  const { BASELINE, CANDIDATE, CASE_ID: id } = input;
  const scenario = decisions.find(item => item.id === id);
  const prompts = [BASELINE, CANDIDATE].map(sha => packet(directory, sha, id));
  assert.ok(prompts[0] !== prompts[1], 'No guidance changed for the selected case.');
  const rows = [];
  publish([
    '## Codex comparison · ' + id + ' · ' + hostedModel + ' · ' + input.EVAL_ENVIRONMENT, '',
    '| Side | Revision | Score | Input | Cached | Output | Recorded US cents |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
  ].join('\n'));
  for (const [index, sha] of [BASELINE, CANDIDATE].entries()) {
    const result = await evaluate(prompts[index]);
    const checks = grade(scenario, { ...result, promptOnly: true });
    const { tokens, recordedCents } = result.metrics;
    const score = checks.filter(check => check.pass).length + '/' + checks.length;
    publish('| ' + [index ? 'After' : 'Before', sha, score, count(tokens.input), count(tokens.cached),
      count(tokens.output), count(recordedCents)].join(' | ') + ' |');
    rows.push({ client: 'codex', case: id, checks });
  }
  const [before, after] = rows;
  const comparison = compareRows([before], [after]);
  publish('\nRecorded spend is provisional. Missing usage is shown as —. Cached input is included in input.\n');
  publish('| Criterion | Before | After |\n| --- | --- | --- |');
  for (const [index, check] of before.checks.entries()) {
    publish('| ' + [check.id, check.pass ? 'pass' : 'fail', after.checks[index].pass ? 'pass' : 'fail'].join(' | ') + ' |');
  }
  return comparison;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const publish = text => appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
  try {
    const run = agentsClient(process.env.OPENAI_API_KEY, process.env.GITHUB_RUN_ID, { environment: process.env.EVAL_ENVIRONMENT });
    delete process.env.OPENAI_API_KEY;
    const result = await compare(process.env, process.cwd(), run, publish);
    publish(result.preserved ? '\nNo regression or critical candidate failure.' : '\nRegression or critical candidate failure.');
    if (!result.preserved) process.exitCode = 1;
  } catch (error) {
    publish('\nComparison incomplete. ' + (error instanceof AgentsError ? error.message : 'Unable to verify or complete both trials.'));
    process.exitCode = 2;
  }
}
