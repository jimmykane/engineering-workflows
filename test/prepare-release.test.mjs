import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { withCandidateSkill } from '../scripts/prepare-release.mjs';

function skills(t) {
  const root = mkdtempSync(join(tmpdir(), 'engineering-prepare-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const personal = join(root, '.agents/skills/engineering-feature-delivery');
  const generated = join(root, 'generated');
  mkdirSync(dirname(personal), { recursive: true });
  mkdirSync(generated);
  writeFileSync(join(generated, 'SKILL.md'), 'candidate skill');
  return { personal, generated, backup: join(root, '.agents/.engineering-workflows-release-pilot') };
}

test('preparing a release restores the original personal skill when the pilot fails', async t => {
  const { personal, generated, backup } = skills(t);
  mkdirSync(personal);
  writeFileSync(join(personal, 'SKILL.md'), 'original skill');
  writeFileSync(join(personal, 'personal-notes.md'), 'personal notes');

  await assert.rejects(withCandidateSkill(personal, generated, async () => {
    assert.equal(readFileSync(join(personal, 'SKILL.md'), 'utf8'), 'candidate skill');
    assert.equal(readFileSync(join(backup, 'original', 'SKILL.md'), 'utf8'), 'original skill');
    throw new Error('Pilot failed');
  }), /Pilot failed/);

  assert.equal(readFileSync(join(personal, 'SKILL.md'), 'utf8'), 'original skill');
  assert.equal(readFileSync(join(personal, 'personal-notes.md'), 'utf8'), 'personal notes');
  assert.equal(existsSync(backup), false);
});

test('a concurrent release pilot cannot use another run’s temporary skill', async t => {
  const { personal, generated, backup } = skills(t);
  const gate = Promise.withResolvers();
  const pilot = withCandidateSkill(personal, generated, () => gate.promise);
  try {
    assert.equal(readFileSync(join(personal, 'SKILL.md'), 'utf8'), 'candidate skill');
    await assert.rejects(withCandidateSkill(personal, generated, () => assert.fail('Overlapping pilot ran')), /Another pilot/);
  } finally {
    gate.resolve();
    await pilot;
  }
  assert.equal(existsSync(personal), false);
  assert.equal(existsSync(backup), false);
});
