import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const stableTag = /^v\d+\.\d+\.\d+$/;
const sha = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const fix = /^fix(?:\([^()]+\))?!?:/;
const feat = /^feat(?:\([^()]+\))?!?:/;
const preflightOnly = [
  'AGENTS.md', 'README.md', 'docs/', '.github/workflows/', 'evals/', 'test/',
  'scripts/release-preflight.mjs', 'scripts/release-plan.mjs', 'scripts/live-pilot.mjs', 'scripts/publish-release.sh',
];

export function planRelease(root, before, candidate) {
  assert.match(before ?? '', sha, 'Provide the pre-push commit SHA.');
  assert.match(candidate ?? '', sha, 'Provide the candidate commit SHA.');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trimEnd();
  const subjects = range => git('log', '--full-history', '--no-merges', '--format=%s', range,
    '--', '.', ...preflightOnly.map(path => `:(exclude)${path}`)).split('\n');
  const releaseCommit = subject => fix.test(subject) || feat.test(subject);
  const newBranch = /^0+$/.test(before);
  if (!newBranch && !subjects(`${before}..${candidate}`).some(releaseCommit)) return {};

  const tags = (...args) => git('tag', '--sort=-version:refname', ...args).split('\n').filter(tag => stableTag.test(tag));
  const covered = tags('--contains', candidate);
  const exact = tags('--points-at', candidate);
  if (covered.some(tag => !exact.includes(tag))) return {};
  if (exact.some(tag => git('cat-file', '-t', `refs/tags/${tag}`) !== 'tag' ||
    !git('cat-file', '-p', `refs/tags/${tag}`).split('\n').includes(releaseMarker(candidate)))) return {};

  const previousTag = tags('--merged', candidate).find(tag => !exact.includes(tag));
  assert.ok(previousTag, 'Automatic publishing needs a previous stable release tag.');
  const unreleased = subjects(`refs/tags/${previousTag}..${candidate}`);
  if (!unreleased.some(releaseCommit)) return {};
  const [major, minor, patch] = previousTag.slice(1).split('.').map(BigInt);
  const feature = unreleased.some(subject => feat.test(subject));
  const releaseTag = feature ? `v${major}.${minor + 1n}.0` : `v${major}.${minor}.${patch + 1n}`;
  if (exact.length) assert.deepEqual(exact, [releaseTag], 'An automatic tag already exists at an unexpected version.');
  assert.ok(!tags('--list', releaseTag).length || exact.includes(releaseTag), `${releaseTag} already identifies another commit.`);
  return { releaseTag, previousTag };
}

export function releaseMarker(candidate) {
  return `<!-- engineering-workflows automatic release ${candidate} -->`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const plan = planRelease(fileURLToPath(new URL('../', import.meta.url)), ...process.argv.slice(2));
  console.log(`release_tag=${plan.releaseTag ?? ''}\nprevious_tag=${plan.previousTag ?? ''}`);
}
