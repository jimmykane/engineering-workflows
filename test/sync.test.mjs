import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncWorkflow } from '../scripts/sync.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixtures = mkdtempSync(join(tmpdir(), 'engineering-workflows-test-'));
const repo = join(fixtures, 'source');
const skill = 'skills/feature-delivery/SKILL.md';
const agentCopy = '.agents/skills/feature-delivery/SKILL.md';
const claudeCopy = '.claude/skills/feature-delivery/SKILL.md';
const lock = '.agents/engineering-workflows.lock.json';
const templates = ['templates/AGENTS.md', 'templates/pull_request_template.md'];

after(() => rmSync(fixtures, { recursive: true, force: true }));

function git(directory, ...args) {
  return execFileSync('git', ['-C', directory, ...args], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
}

function init(directory) {
  mkdirSync(directory);
  git(directory, 'init', '-q', '--initial-branch=main');
  return directory;
}

function commit(directory, message) {
  git(directory, 'add', '.');
  git(directory, '-c', 'user.name=Workflow test', '-c', 'user.email=workflow-test@example.invalid',
    '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '--no-gpg-sign', '-m', message);
  return git(directory, 'rev-parse', 'HEAD');
}

init(repo);
for (const path of ['scripts/sync.mjs', skill, ...templates]) {
  const dest = join(repo, path);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(join(root, path), dest);
}
const original = readFileSync(join(repo, skill), 'utf8');
const first = commit(repo, 'First workflow');
git(repo, '-c', 'tag.gpgSign=false', 'tag', 'v0.1.0', first);
writeFileSync(join(repo, skill), `${original}\nA fixture-only update.\n`);
const second = commit(repo, 'Updated workflow');
writeFileSync(join(repo, skill), 'Uncommitted source content.\n');

function target(t) {
  return init(join(fixtures, t.name.replace(/\W+/g, '-')));
}

function install(directory, options = {}) {
  return syncWorkflow({ mode: 'project', ref: 'v0.1.0', target: directory, localPilot: true, ...options }, { repo });
}

function read(directory, path) {
  return readFileSync(join(directory, path), 'utf8');
}

test('previews, pins tracked blobs for every client, and reapplies without writing', t => {
  const directory = target(t);
  assert.match(install(directory).join('\n'), new RegExp(first));
  assert.equal(existsSync(join(directory, '.agents')), false);

  install(directory, { apply: true });
  assert.equal(read(directory, agentCopy), original);
  assert.equal(read(directory, claudeCopy), original);
  assert.equal(read(directory, 'CLAUDE.md'), '@AGENTS.md\n');
  assert.ok(existsSync(join(directory, '.github/pull_request_template.md')));
  assert.match(read(directory, 'AGENTS.md'), /\.agents\/skills\/feature-delivery\/SKILL\.md/);
  assert.equal(JSON.parse(read(directory, lock)).commit, first);
  commit(directory, 'Pin workflow');

  assert.match(install(directory, { apply: true }).join('\n'), /Already up to date/);
  assert.equal(git(directory, 'status', '--porcelain'), '');
  assert.throws(() => install(directory, { ref: 'main' }), /unavailable/);
});

test('updates only on apply and keeps project-owned instructions and templates', t => {
  const directory = target(t);
  const localFiles = ['AGENTS.md', 'CLAUDE.md', '.github/pull_request_template.md'];
  for (const path of localFiles) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), 'Existing project guidance.\n');
  }
  const initial = install(directory, { apply: true }).join('\n');
  assert.match(initial, /Review existing CLAUDE\.md.*\n@AGENTS\.md/);
  assert.match(install(directory, { ref: second }).join('\n'), /Update .agents\/engineering-workflows.lock.json/);
  assert.equal(JSON.parse(read(directory, lock)).commit, first);
  assert.equal(read(directory, claudeCopy), original);

  install(directory, { ref: second, apply: true });
  assert.equal(JSON.parse(read(directory, lock)).commit, second);
  assert.match(read(directory, agentCopy), /A fixture-only update/);
  assert.equal(read(directory, agentCopy), read(directory, claudeCopy));
  for (const path of localFiles) assert.equal(read(directory, path), 'Existing project guidance.\n');
});

test('refuses conflicts before updating any managed file', t => {
  const directory = target(t);
  install(directory, { apply: true });
  writeFileSync(join(directory, claudeCopy), 'Local edits.\n');
  const before = read(directory, lock);

  assert.throws(() => install(directory, { ref: second, apply: true }), /Installation conflicts at .claude\/skills/);
  assert.equal(read(directory, agentCopy), original);
  assert.equal(read(directory, lock), before);
  assert.equal(read(directory, claudeCopy), 'Local edits.\n');
});

test('rejects symlink destinations and non-root project targets', t => {
  const directory = target(t);
  const other = mkdirSync(join(directory, 'other'), { recursive: true });
  symlinkSync(relative(directory, other), join(directory, '.agents'), 'dir');
  assert.throws(() => install(directory, { apply: true }), /regular directory at .agents/);
  assert.throws(() => install(other, { apply: true }), /checkout root/);
  assert.equal(existsSync(join(other, 'skills')), false);
});

test('project CLI confines distribution to private GitHub remotes or the explicit remote-free pilot', t => {
  const directory = target(t);
  const mockBin = join(directory, 'bin');
  mkdirSync(mockBin);
  writeFileSync(join(mockBin, 'gh'), `#!/bin/sh
[ "$3" = --hostname ] && [ "$4" = github.com ] || exit 1
case "$2" in
  repos/test/private) printf 'Test/Private\tprivate\n' ;;
  repos/test/public) printf 'Test/Public\tpublic\n' ;;
  *) exit 1 ;;
esac
`, { mode: 0o700 });
  const cli = (...args) => spawnSync(process.execPath, [join(repo, 'scripts/sync.mjs'), 'project', '--target', directory,
    '--ref', first, ...args], { encoding: 'utf8', env: { ...process.env, PATH: `${mockBin}:${process.env.PATH}` } });

  assert.match(cli('--apply').stderr, /requires a verified private GitHub origin/);
  git(directory, 'remote', 'add', 'origin', 'git@github.com:Test/Public.git');
  assert.match(cli('--apply').stderr, /not verified private/);
  assert.match(cli('--local-pilot', '--apply').stderr, /zero Git remotes/);
  git(directory, 'remote', 'set-url', 'origin', 'https://github.com/Test/Missing');
  assert.match(cli('--apply').stderr, /Could not verify GitHub visibility/);
  git(directory, 'remote', 'set-url', 'origin', 'ssh://git@github.com/Test/Private.git');
  git(directory, 'remote', 'set-url', '--push', 'origin', 'git@github.com:Test/Public.git');
  assert.match(cli('--apply').stderr, /not verified private/);
  assert.equal(existsSync(join(directory, '.agents')), false);
  git(directory, 'remote', 'set-url', '--push', 'origin', 'git@github.com:Test/Private.git');
  assert.equal(cli('--apply').status, 0);
  assert.equal(JSON.parse(read(directory, lock)).commit, first);
});

test('installs the shared engineering skill in all three profile layouts', t => {
  const profile = target(t);
  const destinations = {
    codex: '.agents/skills', claude: '.claude/skills', antigravity: '.gemini/config/skills',
  };
  for (const [client, destination] of Object.entries(destinations)) {
    const options = { mode: 'personal', client, ref: first };
    const dir = join(profile, destination, 'engineering-feature-delivery');
    syncWorkflow(options, { profile, repo });
    assert.equal(existsSync(dir), false);

    syncWorkflow({ ...options, apply: true }, { profile, repo });
    assert.match(read(dir, 'SKILL.md'), /^name: engineering-feature-delivery$/m);
    assert.match(read(dir, 'SKILL.md'), /use the project copy/);
    assert.equal(JSON.parse(read(dir, 'engineering-workflows.lock.json')).commit, first);
  }
});

const legacyUserDir = '.agents/skills/personal-feature-delivery';
const currentUserDir = '.agents/skills/engineering-feature-delivery';
const lockName = 'engineering-workflows.lock.json';

function legacyUserInstall(profile) {
  const dir = join(profile, legacyUserDir);
  mkdirSync(dir, { recursive: true });
  const content = original.replace('name: feature-delivery', 'name: personal-feature-delivery');
  writeFileSync(join(dir, 'SKILL.md'), content);
  writeFileSync(join(dir, lockName), JSON.stringify({
    source: 'jimmykane/engineering-workflows',
    commit: first,
    files: { [`${legacyUserDir}/SKILL.md`]: createHash('sha256').update(content).digest('hex') },
  }));
  return dir;
}

test('previews the rename and migrates an older managed skill without removing other files', t => {
  const profile = target(t);
  const previous = legacyUserInstall(profile);
  const current = join(profile, currentUserDir);
  const input = { mode: 'personal', client: 'codex', ref: second };
  writeFileSync(join(previous, 'notes.md'), 'Local notes.\n');

  const preview = syncWorkflow(input, { profile, repo }).join('\n');
  assert.match(preview, new RegExp(`${first} -> ${second}`));
  assert.match(preview, /Add .agents\/skills\/engineering-feature-delivery\/SKILL.md/);
  assert.match(preview, /Remove .agents\/skills\/personal-feature-delivery\/SKILL.md/);
  assert.equal(existsSync(current), false);
  assert.ok(existsSync(join(previous, 'SKILL.md')));

  syncWorkflow({ ...input, apply: true }, { profile, repo });
  assert.match(read(current, 'SKILL.md'), /^name: engineering-feature-delivery$/m);
  assert.match(read(current, 'SKILL.md'), /A fixture-only update/);
  assert.equal(JSON.parse(read(current, lockName)).commit, second);
  assert.equal(existsSync(join(previous, 'SKILL.md')), false);
  assert.equal(existsSync(join(previous, lockName)), false);
  assert.equal(read(previous, 'notes.md'), 'Local notes.\n');
  assert.match(syncWorkflow({ ...input, apply: true }, { profile, repo }).join('\n'), /Already up to date/);
});

test('keeps an edited legacy skill in place and reports the conflict', t => {
  const profile = target(t);
  const previous = legacyUserInstall(profile);
  const installed = { mode: 'personal', client: 'codex', ref: second, apply: true };
  writeFileSync(join(previous, 'SKILL.md'), 'Local edits.\n');
  assert.throws(() => syncWorkflow(installed, { profile, repo }), /Installation conflicts at .agents\/skills\/personal-feature-delivery/);
  assert.equal(read(previous, 'SKILL.md'), 'Local edits.\n');
  assert.equal(existsSync(join(profile, currentUserDir)), false);
});

test('respects a running legacy installer during the rename', t => {
  const profile = target(t);
  const previous = legacyUserInstall(profile);
  mkdirSync(join(previous, `${lockName}.installing`));
  const installed = { mode: 'personal', client: 'codex', ref: second, apply: true };
  assert.throws(() => syncWorkflow(installed, { profile, repo }), /Another install is active/);
  assert.ok(existsSync(join(previous, 'SKILL.md')));
  assert.equal(existsSync(join(profile, currentUserDir, 'SKILL.md')), false);
  assert.equal(existsSync(join(profile, currentUserDir, `${lockName}.installing`)), false);
});
