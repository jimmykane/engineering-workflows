import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { planRelease, releaseMarker } from '../scripts/release-plan.mjs';

function repository(t) {
  const scratch = mkdtempSync(join(tmpdir(), 'engineering-release-test-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const root = join(scratch, 'work');
  mkdirSync(root);
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.name', 'Release test');
  git('config', 'user.email', 'release-test@example.invalid');
  git('config', 'core.hooksPath', '/dev/null');
  function commit(subject, path = 'skills/feature-delivery/SKILL.md') {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, subject);
    git('add', '--', path);
    git('commit', '--quiet', '--no-gpg-sign', '-m', subject);
    return git('rev-parse', 'HEAD');
  }
  const baseline = commit('Initial release');
  git('tag', 'v0.2.0');
  return { root, scratch, git, commit, baseline };
}

test('only a new product fix or feature qualifies a main push', t => {
  const { root, commit, baseline } = repository(t);
  const fix = commit('fix(installer): preserve an existing pin');
  assert.deepEqual(planRelease(root, baseline, fix), { releaseTag: 'v0.2.1', previousTag: 'v0.2.0' });
  const docs = commit('docs: clarify the installer', 'README.md');
  assert.deepEqual(planRelease(root, fix, docs), {});
  const ci = commit('fix: correct the release job', '.github/workflows/release-preflight.yml');
  assert.deepEqual(planRelease(root, docs, ci), {});
  const automation = commit('ci: run integration checks', 'scripts/sync.mjs');
  assert.deepEqual(planRelease(root, ci, automation), {});
  const feature = commit('feat(workflow): handle a new decision');
  const candidate = commit('docs: add examples', 'docs/guide.md');
  assert.deepEqual(planRelease(root, baseline, candidate), { releaseTag: 'v0.3.0', previousTag: 'v0.2.0' });
  const followup = commit('fix: keep the handoff stable');
  assert.deepEqual(planRelease(root, candidate, followup), { releaseTag: 'v0.3.0', previousTag: 'v0.2.0' });
  assert.deepEqual(planRelease(root, feature, candidate), {});
});

test('covered commits and hand-created tags cannot publish, and an interrupted auto tag can be retried', t => {
  const { root, git, commit, baseline } = repository(t);
  const fix = commit('fix: guard the installer');
  const feature = commit('feat: add a workflow');
  assert.deepEqual(planRelease(root, baseline, feature), { releaseTag: 'v0.3.0', previousTag: 'v0.2.0' });
  git('-c', 'tag.gpgSign=false', 'tag', '-a', 'v0.3.0', '-m', releaseMarker(feature), feature);
  assert.deepEqual(planRelease(root, baseline, fix), {});
  assert.deepEqual(planRelease(root, baseline, feature), { releaseTag: 'v0.3.0', previousTag: 'v0.2.0' });
  const next = commit('fix: preserve the checks');
  git('tag', 'v0.3.1', next);
  assert.deepEqual(planRelease(root, feature, next), {});
  git('tag', '-d', 'v0.3.1');
  const other = commit('docs: add a manual', 'README.md');
  git('tag', 'v0.3.1', other);
  const later = commit('fix: correct a skill rule');
  assert.deepEqual(planRelease(root, other, later), { releaseTag: 'v0.3.2', previousTag: 'v0.3.1' });
  const divergent = git('-c', 'commit.gpgsign=false', 'commit-tree', `${baseline}^{tree}`, '-p', baseline, '-m', 'Another release branch');
  git('tag', 'v0.3.2', divergent);
  assert.throws(() => planRelease(root, other, later), /already identifies another commit/);
});

test('publish checks the gate and candidate, then creates the remote tag and release once', t => {
  const { root, scratch, git, commit, baseline } = repository(t);
  const candidate = commit('fix: preserve the timer fixture');
  const remote = join(scratch, 'origin.git');
  git('init', '--bare', '--quiet', remote);
  git('remote', 'add', 'origin', remote);
  git('push', '--quiet', 'origin', 'main', 'refs/tags/v0.2.0');
  const bin = join(scratch, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), `#!/bin/bash
set -eu
case "$1 $2" in
  'run list') printf 'completed\\t%s\\n' "$TEST_CONCLUSION";;
  'release list') if [[ -f "$RUNNER_TEMP/published" ]]; then echo "$RELEASE_TAG"; fi;;
  'release create') test "$TEST_CONCLUSION" = success; test ! -f "$RUNNER_TEMP/published"
    grep -Fq 'Standard checks passed' "$RUNNER_TEMP/publish-notes.md"
    if [[ "$TEST_REJECT_RELEASE" == yes ]]; then exit 1; fi
    touch "$RUNNER_TEMP/published";;
  'release view') printf '%s\\tfalse\\n' "$RELEASE_TAG";;
  *) exit 99;;
esac
`, { mode: 0o700 });
  mkdirSync(join(root, 'scripts'));
  const scripts = new URL('../scripts/', import.meta.url);
  cpSync(fileURLToPath(new URL('release-plan.mjs', scripts)), join(root, 'scripts/release-plan.mjs'));
  const notes = Buffer.from(`- Candidate commit \`${candidate}\`.\n`).toString('base64');
  const publish = (TEST_CONCLUSION, TEST_REJECT_RELEASE, RELEASE_PILOT_NOTES = notes) => spawnSync(
    'bash', [fileURLToPath(new URL('publish-release.sh', scripts))], {
      cwd: root, encoding: 'utf8', env: { ...process.env, RUNNER_TEMP: scratch, PATH: `${bin}:${process.env.PATH}`,
        RELEASE_SHA: candidate, RELEASE_BEFORE: baseline, RELEASE_TAG: 'v0.2.1', RELEASE_PREVIOUS_TAG: 'v0.2.0',
        RELEASE_NOTES: notes, RELEASE_PILOT_NOTES, TEST_CONCLUSION, TEST_REJECT_RELEASE },
    },
  );
  assert.notEqual(publish('failure', '').status, 0);
  assert.notEqual(publish('success', '', Buffer.from('Wrong candidate').toString('base64')).status, 0);
  assert.equal(git('ls-remote', 'origin', 'refs/tags/v0.2.1'), '');
  assert.notEqual(publish('success', 'yes').status, 0, 'A release API failure should leave a retryable tag.');
  assert.equal(git('ls-remote', 'origin', 'refs/tags/v0.2.1^{}').split('\t')[0], candidate);
  const succeeded = publish('success', '');
  assert.equal(succeeded.status, 0, succeeded.stderr);
  assert.match(publish('success', '').stdout, /already published/);
});
