import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { clients } from './clients.mjs';

const source = fileURLToPath(new URL('../', import.meta.url));
const skillSource = 'skills/feature-delivery/SKILL.md';
const projectSkills = ['.agents/skills/feature-delivery/SKILL.md', '.claude/skills/feature-delivery/SKILL.md'];
const projectLock = '.agents/engineering-workflows.lock.json';
const projectStarters = ['AGENTS.md', 'CLAUDE.md', '.github/pull_request_template.md'];
const clientNames = Object.values(clients).map(({ name }) => name).join(', ');

function run(command, args, cwd) {
  return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
}

function git(cwd, ...args) {
  return run('git', args, cwd);
}

function verifyPin(directory, lockPath, skillPaths, release) {
  const pin = JSON.parse(readFileSync(join(directory, lockPath), 'utf8'));
  assert.equal(pin.commit, release.commit, 'The lockfile must pin the selected commit.');

  const license = join(release.directory, 'LICENSE');
  const expectedFiles = [...skillPaths];
  for (const skillPath of skillPaths) {
    const licensePath = `${dirname(skillPath)}/LICENSE`;
    const installedLicense = join(directory, licensePath);
    if (existsSync(license)) {
      assert.deepEqual(readFileSync(installedLicense), readFileSync(license));
      expectedFiles.push(licensePath);
    } else {
      assert.ok(!existsSync(installedLicense), `Unexpected license at ${licensePath}.`);
    }
  }
  assert.deepEqual(Object.keys(pin.files).sort(), expectedFiles.sort(), 'The lockfile must cover all managed files.');
  for (const path of expectedFiles) {
    const digest = createHash('sha256').update(readFileSync(join(directory, path))).digest('hex');
    assert.equal(pin.files[path], digest, `The checksum must match ${path}.`);
  }
}

function verifyPersonal(profile, directory, release) {
  const skillPath = `${directory}/SKILL.md`;
  assert.match(readFileSync(join(profile, skillPath), 'utf8'), /^name: engineering-feature-delivery$/m);
  verifyPin(profile, `${directory}/engineering-workflows.lock.json`, [skillPath], release);
}

async function checkPersonal(profile, release) {
  mkdirSync(profile);
  const installer = pathToFileURL(join(release.directory, 'scripts/sync.mjs')).href;
  const { syncWorkflow } = await import(installer);

  for (const [client, { profile: root }] of Object.entries(clients)) {
    const directory = `${root}/engineering-feature-delivery`;
    const options = { mode: 'personal', client, ref: release.commit };
    syncWorkflow(options, { profile });
    assert.ok(!existsSync(join(profile, directory)), `The ${client} preview must leave its profile untouched.`);
    syncWorkflow({ ...options, apply: true }, { profile });
    verifyPersonal(profile, directory, release);
  }
}

async function checkPersonalUpgrade(profile, previous, candidate) {
  await checkPersonal(profile, previous);
  const { syncWorkflow } = await import(pathToFileURL(join(candidate.directory, 'scripts/sync.mjs')).href);

  for (const [client, { profile: root }] of Object.entries(clients)) {
    const directory = `${root}/engineering-feature-delivery`;
    const lockPath = join(profile, directory, 'engineering-workflows.lock.json');
    const originalPin = readFileSync(lockPath);
    for (const [from, to] of [[previous, candidate], [candidate, previous]]) {
      const before = readFileSync(lockPath);
      const options = { mode: 'personal', client, ref: to.commit };
      syncWorkflow(options, { profile });
      assert.deepEqual(readFileSync(lockPath), before, `The ${client} preview must preserve the pin.`);
      verifyPersonal(profile, directory, from);
      syncWorkflow({ ...options, apply: true }, { profile });
      verifyPersonal(profile, directory, to);
    }
    assert.deepEqual(readFileSync(lockPath), originalPin, `The ${client} rollback must restore the original pin and checksums.`);
  }
}

function initProject(project) {
  mkdirSync(project);
  git(project, 'init', '--quiet');
}

function installProject(project, installer, release, apply = false) {
  const args = [join(installer.directory, 'scripts/sync.mjs'), 'project', '--local-pilot', '--target', project,
    '--ref', release.commit];
  if (apply) args.push('--apply');
  run(process.execPath, args, project);
}

function verifyProject(project, release) {
  verifyPin(project, projectLock, projectSkills, release);
  const skill = readFileSync(join(release.directory, skillSource));
  for (const path of projectSkills) assert.deepEqual(readFileSync(join(project, path)), skill);
}

function checkpoint(project) {
  git(project, 'add', '--all');
  git(project, '-c', 'user.name=Release preflight', '-c', 'user.email=preflight@example.invalid',
    '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '--no-gpg-sign', '-m', 'Record disposable installation');
  return git(project, 'rev-parse', 'HEAD');
}

function previewProject(project, installer, release) {
  installProject(project, installer, release);
  assert.equal(git(project, 'status', '--porcelain', '--untracked-files=all'), '', 'Preview changed project files.');
}

function escapeMarkdown(value) {
  return value.replace(/[\\`*_{}\[\]<>]/g, '\\$&');
}

function previousReleaseTag(candidateCommit) {
  const tags = git(source, 'tag', '--merged', candidateCommit, '--sort=-version:refname').split('\n');
  const tag = tags.find(name => /^v\d+\.\d+\.\d+$/.test(name) &&
    git(source, 'rev-parse', '--verify', `refs/tags/${name}^{commit}`) !== candidateCommit);
  assert.ok(tag, 'No earlier stable release tag was found. Provide --previous-tag to choose a baseline.');
  return tag;
}

async function main() {
  const { values } = parseArgs({ options: {
    'release-tag': { type: 'string' }, 'previous-tag': { type: 'string' }, candidate: { type: 'string' },
  } });
  const releaseTag = values['release-tag'];
  assert.match(values.candidate ?? '', /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/, 'Provide a full candidate commit SHA.');
  const candidateCommit = git(source, 'rev-parse', '--verify', `${values.candidate}^{commit}`);
  assert.equal(candidateCommit, values.candidate, 'The candidate SHA must identify a commit.');
  const previousTag = values['previous-tag'] || previousReleaseTag(candidateCommit);
  assert.notEqual(releaseTag, previousTag, 'Choose a new release tag.');
  for (const tag of [releaseTag, previousTag].filter(Boolean)) git(source, 'check-ref-format', `refs/tags/${tag}`);
  const previousCommit = git(source, 'rev-parse', '--verify', `refs/tags/${previousTag}^{commit}`);
  assert.notEqual(candidateCommit, previousCommit, 'The candidate must differ from the previous release.');

  const scratch = mkdtempSync(join(tmpdir(), 'engineering-workflows-preflight-'));
  const candidate = { directory: join(scratch, 'candidate'), commit: candidateCommit };
  const previous = { directory: join(scratch, 'previous'), commit: previousCommit };
  const profile = join(scratch, 'profile');
  const upgradeProfile = join(scratch, 'upgrade-profile');
  const freshProject = join(scratch, 'fresh-project');
  const upgradeProject = join(scratch, 'upgrade-project');

  try {
    git(source, 'clone', '--quiet', '--no-checkout', '--no-hardlinks', source, candidate.directory);
    git(candidate.directory, 'checkout', '--quiet', '--detach', candidate.commit);
    git(candidate.directory, 'worktree', 'add', '--quiet', '--detach', previous.directory, previous.commit);

    console.error(`Running the test suite on ${candidate.commit}`);
    const tap = run(process.execPath, ['--test', '--test-reporter=tap'], candidate.directory);
    console.error(tap);
    const passed = tap.match(/^# pass ([1-9]\d*)$/m);
    assert.ok(passed, 'The candidate test suite must have passing tests.');

    console.error('Checking clean personal and project installs');
    await checkPersonal(profile, candidate);
    initProject(freshProject);
    previewProject(freshProject, candidate, candidate);
    installProject(freshProject, candidate, candidate, true);
    verifyProject(freshProject, candidate);
    for (const path of projectStarters) assert.ok(existsSync(join(freshProject, path)), `Missing ${path}.`);

    // v0.1.0 used a different personal skill name and directory.
    const personalUpgrade = previousTag !== 'v0.1.0';
    if (personalUpgrade) {
      console.error(`Checking personal upgrade and rollback against ${previousTag}`);
      await checkPersonalUpgrade(upgradeProfile, previous, candidate);
    }

    console.error(`Checking project upgrade from ${previousTag}`);
    initProject(upgradeProject);
    installProject(upgradeProject, previous, previous, true);
    verifyProject(upgradeProject, previous);
    const initial = checkpoint(upgradeProject);
    previewProject(upgradeProject, candidate, candidate);
    installProject(upgradeProject, candidate, candidate, true);
    verifyProject(upgradeProject, candidate);
    git(upgradeProject, 'diff', '--exit-code', initial, '--', ...projectStarters);

    console.error(`Checking project rollback to ${previousTag}`);
    checkpoint(upgradeProject);
    previewProject(upgradeProject, candidate, previous);
    installProject(upgradeProject, candidate, previous, true);
    verifyProject(upgradeProject, previous);
    git(upgradeProject, 'diff', '--exit-code', initial, '--', ...projectStarters);

    const subjects = git(source, 'log', '--no-merges', '--format=%s', `${previous.commit}..${candidate.commit}`);
    const changes = subjects ? subjects.split('\n').map(subject => `- ${escapeMarkdown(subject)}`) : ['- Summarize the changes for adopters.'];
    return [
      `# Engineering Workflows ${releaseTag ? escapeMarkdown(releaseTag) : '— next release'}`,
      '',
      '## Changes',
      '',
      ...changes,
      '',
      '## Verification',
      '',
      `- Candidate commit \`${candidate.commit}\`.`,
      `- Previous release ${escapeMarkdown(previousTag)} at \`${previous.commit}\`.`,
      `- ${passed[1]} automated tests passed on Node.js ${process.versions.node}.`,
      `- Clean personal installs passed for ${clientNames}.`,
      personalUpgrade
        ? `- Personal upgrade and rollback passed for ${clientNames} using ${escapeMarkdown(previousTag)}.`
        : '- Personal upgrade and rollback require the current skill layout introduced in v0.2.0.',
      '- Clean project install, project upgrade, and project rollback passed in disposable checkouts.',
      '',
      '## Maintainer review',
      '',
      ...(releaseTag ? [] : ['- Set the release version.']),
      '- Add the live client pilot results, client versions, and any adopter steps before tagging.',
    ].join('\n');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

try {
  console.log(await main());
} catch (error) {
  if (error.stdout) console.error(error.stdout);
  console.error(error.stderr || error.message);
  process.exitCode = 1;
}
