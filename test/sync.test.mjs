import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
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
const projectLicenses = [agentCopy, claudeCopy].map(path => `${dirname(path)}/LICENSE`);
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
const updated = `${original}\nA fixture-only update.\n`;
writeFileSync(join(repo, skill), updated);
copyFileSync(join(root, 'LICENSE'), join(repo, 'LICENSE'));
const license = readFileSync(join(repo, 'LICENSE'), 'utf8');
const licenseHash = createHash('sha256').update(license).digest('hex');
const second = commit(repo, 'Updated workflow');
writeFileSync(join(repo, skill), 'Uncommitted source content.\n');
writeFileSync(join(repo, 'LICENSE'), 'Uncommitted license content.\n');

function target(t) {
  return init(join(fixtures, t.name.replace(/\W+/g, '-')));
}

function install(directory, options = {}) {
  return syncWorkflow({ mode: 'project', ref: 'v0.1.0', target: directory, localPilot: true, ...options }, { repo });
}

function read(directory, path) {
  return readFileSync(join(directory, path), 'utf8');
}

test('previews, pins tracked skill and license copies, and reapplies without writing', t => {
  const directory = target(t);
  const options = { ref: second };
  assert.match(install(directory, options).join('\n'), new RegExp(second));
  assert.equal(existsSync(join(directory, '.agents')), false);

  install(directory, { ...options, apply: true });
  assert.equal(read(directory, agentCopy), updated);
  assert.equal(read(directory, claudeCopy), updated);
  assert.equal(read(directory, 'CLAUDE.md'), '@AGENTS.md\n');
  assert.ok(existsSync(join(directory, '.github/pull_request_template.md')));
  assert.match(read(directory, 'AGENTS.md'), /\.agents\/skills\/feature-delivery\/SKILL\.md/);
  const pin = JSON.parse(read(directory, lock));
  assert.equal(pin.commit, second);
  for (const path of projectLicenses) {
    assert.equal(read(directory, path), license);
    assert.equal(pin.files[path], licenseHash);
  }
  commit(directory, 'Pin workflow');

  assert.match(install(directory, { ...options, apply: true }).join('\n'), /Already up to date/);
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
  const preview = install(directory, { ref: second }).join('\n');
  assert.match(preview, /Update .agents\/engineering-workflows.lock.json/);
  assert.equal(JSON.parse(read(directory, lock)).commit, first);
  assert.equal(read(directory, claudeCopy), original);
  for (const path of projectLicenses) {
    assert.ok(preview.includes(`Add ${path}`));
    assert.equal(existsSync(join(directory, path)), false);
  }

  install(directory, { ref: second, apply: true });
  assert.equal(JSON.parse(read(directory, lock)).commit, second);
  assert.match(read(directory, agentCopy), /A fixture-only update/);
  assert.equal(read(directory, agentCopy), read(directory, claudeCopy));
  for (const path of projectLicenses) assert.equal(read(directory, path), license);
  for (const path of localFiles) assert.equal(read(directory, path), 'Existing project guidance.\n');
});

test('preserves a local license when an upgrade would claim its path', t => {
  const directory = target(t);
  install(directory, { apply: true });
  const [existingLicense, otherLicense] = projectLicenses;
  writeFileSync(join(directory, existingLicense), 'Local license.\n');

  assert.throws(() => install(directory, { ref: second, apply: true }), /Installation conflicts at .*\/LICENSE/);
  assert.equal(read(directory, existingLicense), 'Local license.\n');
  assert.equal(existsSync(join(directory, otherLicense)), false);
  assert.equal(read(directory, agentCopy), original);
  assert.equal(JSON.parse(read(directory, lock)).commit, first);
});

test('removes only unmodified, managed license copies when moving to an older pin', t => {
  const directory = target(t);
  install(directory, { ref: second, apply: true });
  const [firstLicense] = projectLicenses;
  writeFileSync(join(directory, firstLicense), 'Local license edit.\n');
  assert.throws(() => install(directory, { apply: true }), /Installation conflicts at .*\/LICENSE/);
  assert.equal(read(directory, firstLicense), 'Local license edit.\n');
  assert.equal(JSON.parse(read(directory, lock)).commit, second);

  writeFileSync(join(directory, firstLicense), license);
  const preview = install(directory).join('\n');
  for (const path of projectLicenses) {
    assert.ok(preview.includes(`Remove ${path}`));
    assert.equal(read(directory, path), license);
  }

  install(directory, { apply: true });
  const pin = JSON.parse(read(directory, lock));
  assert.equal(pin.commit, first);
  assert.deepEqual(Object.keys(pin.files), [agentCopy, claudeCopy]);
  for (const path of projectLicenses) assert.equal(existsSync(join(directory, path)), false);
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
    assert.equal(existsSync(join(dir, 'LICENSE')), false);

    syncWorkflow({ ...options, ref: second, apply: true }, { profile, repo });
    const pin = JSON.parse(read(dir, 'engineering-workflows.lock.json'));
    assert.equal(pin.commit, second);
    assert.equal(read(dir, 'LICENSE'), license);
    assert.equal(pin.files[`${destination}/engineering-feature-delivery/LICENSE`], licenseHash);
  }
});

test('Hermes personal CLI previews and installs in the selected home', t => {
  const home = realpathSync(target(t));
  const defaultProfile = join(home, process.platform === 'win32' ? 'hermes' : '.hermes');
  const builder = join(defaultProfile, 'profiles/builder');
  const other = join(defaultProfile, 'profiles/other');
  mkdirSync(builder, { recursive: true });
  mkdirSync(other);
  const skillDir = join(builder, 'skills/engineering-feature-delivery');
  const cli = (profileHome, ...args) => spawnSync(process.execPath, [join(repo, 'scripts/sync.mjs'), 'personal',
    '--client', 'hermes', '--ref', second, ...args], {
    encoding: 'utf8', env: {
      ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, HERMES_HOME: profileHome, HERMES_DATA_DIR_SUFFIX: '',
    },
  });

  assert.ok(cli('').stdout.includes(`Hermes profile: ${defaultProfile}`));
  assert.ok(cli(builder).stdout.includes(`Hermes profile: ${builder}`));
  assert.match(cli(other, '--hermes-home', join(home, 'missing'), '--apply').stderr, /existing Hermes profile/);
  const preview = cli(other, '--hermes-home', builder);
  assert.equal(preview.status, 0, preview.stderr);
  assert.ok(preview.stdout.includes(`Skill directory: ${skillDir}`));
  assert.ok(preview.stdout.includes(`uninstalled -> ${second}`));
  assert.equal(existsSync(skillDir), false);

  const applied = cli(other, '--hermes-home', builder, '--apply');
  assert.equal(applied.status, 0, applied.stderr);
  assert.match(read(skillDir, 'SKILL.md'), /^name: engineering-feature-delivery$/m);
  assert.equal(read(skillDir, 'LICENSE'), license);
  const pin = JSON.parse(read(skillDir, 'engineering-workflows.lock.json'));
  assert.equal(pin.commit, second);
  assert.equal(pin.files['skills/engineering-feature-delivery/LICENSE'], licenseHash);
  assert.equal(existsSync(join(defaultProfile, 'skills')), false);
  assert.equal(existsSync(join(other, 'skills')), false);
});

test('Hermes adoption requires an explicit matching release and leaves local edits intact', t => {
  const builder = target(t);
  const skillDir = join(builder, 'skills/engineering-feature-delivery');
  const skillPath = join(skillDir, 'SKILL.md');
  const licensePath = join(skillDir, 'LICENSE');
  const lockPath = join(skillDir, 'engineering-workflows.lock.json');
  const options = { mode: 'personal', client: 'hermes', hermesHome: builder, ref: first, apply: true };
  syncWorkflow(options, { repo });
  const oldSkill = read(skillDir, 'SKILL.md');
  unlinkSync(lockPath);

  const upgrade = { ...options, ref: second };
  const adopt = { ...upgrade, adoptFrom: 'v0.1.0' };
  assert.throws(() => syncWorkflow(upgrade, { repo }), /Installation conflicts/);
  writeFileSync(skillPath, `${oldSkill}\nLocal edit.\n`);
  assert.throws(() => syncWorkflow(adopt, { repo }), /do not match/);
  assert.match(read(skillDir, 'SKILL.md'), /Local edit/);
  writeFileSync(skillPath, oldSkill);
  writeFileSync(licensePath, '');
  assert.throws(() => syncWorkflow(adopt, { repo }), /do not match/);
  assert.equal(read(skillDir, 'LICENSE'), '');
  unlinkSync(licensePath);

  const preview = syncWorkflow({ ...adopt, apply: false }, { repo }).join('\n');
  assert.match(preview, /Adopt the existing Hermes skill/);
  assert.equal(read(skillDir, 'SKILL.md'), oldSkill);
  assert.equal(existsSync(lockPath), false);
  syncWorkflow(adopt, { repo });
  assert.match(read(skillDir, 'SKILL.md'), /A fixture-only update/);
  assert.equal(read(skillDir, 'LICENSE'), license);
  assert.equal(JSON.parse(read(skillDir, 'engineering-workflows.lock.json')).commit, second);
  assert.match(syncWorkflow(adopt, { repo }).join('\n'), /Already up to date/);
});
