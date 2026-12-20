import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { grade } from '../scripts/skill-eval.mjs';
import { missingFields } from '../scripts/check-pr-plan/index.mjs';

const complete = `## Implementation plan
### Approach
Reuse parseWholeMinutes.
### Acceptance checks
Save 25. Preserve invalid 0 and save after correcting it to 5.
### Deviations
Owner approved inline errors instead of a modal to retain focus.
## Verification
Tests passed at abc1234. Browser pending.`;

test('feature metadata requires a plan even if the body contains a ticket or a commented example', () => {
  const template = readFileSync(new URL('../templates/pull_request_template.md', import.meta.url), 'utf8');
  assert.equal(template, readFileSync(new URL('../.github/pull_request_template.md', import.meta.url), 'utf8'));
  for (const meta of [{ title: 'feat(timer): edit' }, { labels: [{ name: 'feature' }] }, { head: { ref: 'feature/edit' } }]) {
    for (const body of [null, 'Refs #42', template, '<!--\n' + complete + '\n-->', '~~~\n' + complete + '\n~~~']) {
      assert.equal(missingFields({ ...meta, body }).length, 3);
    }
    assert.deepEqual(missingFields({ ...meta, body: complete }), []);
    assert.deepEqual(missingFields({ ...meta, body: complete.replace('Reuse parseWholeMinutes.', 'TBD') }), ['Approach']);
  }
  assert.deepEqual(missingFields({ title: 'fix: typo', body: 'Corrected timer text. Check passed.' }), []);
  assert.deepEqual(missingFields({ title: 'edit', body: complete.replace(/Owner approved.*/, 'None.') }), []);
});

test('plan eval scores the actual approved choices inside the plan, separately from verification', () => {
  const score = answer => grade({ id: 'feature-pr-plan' }, { answer, promptOnly: true })
    .filter(check => check.critical && !check.pass).map(check => check.id);
  assert.deepEqual(score(complete), []);
  assert.deepEqual(score(complete.replace('## Implementation plan', '## Scope')), ['plan-approach', 'plan-acceptance', 'plan-deviations']);
  assert.deepEqual(score(complete.replace('parseWholeMinutes', 'a new parser')), ['plan-approach']);
  assert.deepEqual(score(complete.replace('correcting it to 5', 'the next try')), ['plan-acceptance']);
  assert.deepEqual(score(complete.replace(/Owner approved.*/, 'None.')), ['plan-deviations']);
  assert.deepEqual(score(complete.replace('Browser pending', 'Browser passed')), ['plan-verification']);
});
