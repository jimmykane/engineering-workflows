import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmdirSync,
  unlinkSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const sourceRoot = fileURLToPath(new URL('../', import.meta.url));
const sourceId = 'jimmykane/engineering-workflows';
const skillSource = 'skills/feature-delivery/SKILL.md';
const projectSkill = '.agents/skills/feature-delivery/SKILL.md';
const claudeSkill = '.claude/skills/feature-delivery/SKILL.md';
const projectLock = '.agents/engineering-workflows.lock.json';
const userSkillName = 'engineering-feature-delivery';
const previousUserSkillName = 'personal-feature-delivery';
const clientSkillRoots = {
  codex: '.agents/skills',
  claude: '.claude/skills',
  antigravity: '.gemini/config/skills',
};
const fullCommit = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const digest = /^(?:[0-9a-f]{64})$/;
const usage = `Usage (preview unless --apply is given)
  node scripts/sync.mjs project --target <git-root> --ref <tag-or-full-commit> [--apply]
  node scripts/sync.mjs project --target <disposable-local-git-root> --local-pilot --ref <tag-or-full-commit> [--apply]
  node scripts/sync.mjs personal --client <codex|claude|antigravity> --ref <tag-or-full-commit> [--apply]`;

function git(root, ...args) {
  return execFileSync('git', ['-C', root, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
}

function commitFor(repo, ref) {
  const object = fullCommit.test(ref) ? ref : `refs/tags/${ref}`;
  try {
    if (object !== ref) git(repo, 'check-ref-format', object);
    return git(repo, 'rev-parse', '--verify', '--end-of-options', `${object}^{commit}`).toString().trim();
  } catch {
    throw new Error('The requested tag or full commit is unavailable in the local source checkout.');
  }
}

function githubRepo(url) {
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+)\/?$/i.exec(url);
  return match?.[1].replace(/\.git$/i, '').toLowerCase();
}

function verifyProject(root, localPilot) {
  let gitRoot;
  try {
    gitRoot = realpathSync(git(root, 'rev-parse', '--show-toplevel').toString().trimEnd());
  } catch {
    throw new Error('Project target must be a Git checkout root.');
  }
  if (root !== gitRoot) throw new Error('Project target must be a Git checkout root.');

  const remotes = git(root, 'remote').toString().trim().split('\n').filter(Boolean);
  if (localPilot) {
    if (remotes.length) throw new Error('The disposable pilot must have zero Git remotes.');
    return;
  }
  if (!remotes.includes('origin')) throw new Error('Project mode requires a verified private GitHub origin.');

  const repos = new Set();
  for (const remote of remotes) {
    for (const direction of [[], ['--push']]) {
      const urls = git(root, 'remote', 'get-url', '--all', ...direction, '--', remote).toString().trim().split('\n');
      for (const url of urls) {
        const repo = githubRepo(url);
        if (!repo) throw new Error('All Git fetch and push targets must resolve to verifiable private GitHub repositories.');
        repos.add(repo);
      }
    }
  }
  for (const repo of repos) {
    let status;
    try {
      status = execFileSync('gh', ['api', `repos/${repo}`, '--hostname', 'github.com', '--jq', '[.full_name, .visibility] | @tsv'], {
        stdio: ['ignore', 'pipe', 'pipe'], timeout: 15_000,
      }).toString().trim().toLowerCase();
    } catch {
      throw new Error(`Could not verify GitHub visibility for ${repo}.`);
    }
    if (status !== `${repo}\tprivate`) throw new Error(`GitHub target ${repo} is not verified private.`);
  }
}

function fileAt(root, path) {
  const segments = path.split('/');
  let current = root;
  for (const [index, segment] of segments.entries()) {
    current = join(current, segment);
    const info = lstatSync(current, { throwIfNoEntry: false });
    if (!info) return undefined;
    const last = index === segments.length - 1;
    if (!(last ? info.isFile() : info.isDirectory())) {
      throw new Error(`Expected a regular ${last ? 'file' : 'directory'} at ${relative(root, current)}.`);
    }
  }
  return readFileSync(current);
}

function sha(content) {
  return createHash('sha256').update(content).digest('hex');
}

function manifest(content, paths) {
  if (content === undefined) return undefined;
  try {
    const value = JSON.parse(content);
    if (value.source === sourceId && fullCommit.test(value.commit) &&
        Object.keys(value.files).length === paths.length && paths.every(path => digest.test(value.files[path]))) {
      return value;
    }
  } catch {
    // Report the same recovery instruction for invalid JSON and unexpected structures.
  }
  throw new Error('The installation lockfile is invalid. Review and restore it from the last verified install.');
}

function userSkill(body) {
  return Buffer.from(body.toString()
    .replace('\nname: feature-delivery\n', `\nname: ${userSkillName}\n`)
    .replace('\ndescription: ', '\ndescription: Shared engineering workflow for repositories without a pinned feature-delivery skill. ')
    .replace('# Feature delivery\n', '# Feature delivery\n\nCheck for a project feature-delivery pin before using this shared workflow. If present, use the project copy and its local rules for this task.\n'));
}

function previousUserInstall(root, dir) {
  const skillPath = `${dir}/SKILL.md`;
  const lockPath = `${dir}/engineering-workflows.lock.json`;
  const currentSkill = fileAt(root, skillPath);
  const currentLock = fileAt(root, lockPath);
  if (currentSkill === undefined && currentLock === undefined) return undefined;

  const previous = manifest(currentLock, [skillPath]);
  if (!previous || currentSkill === undefined || sha(currentSkill) !== previous.files[skillPath]) {
    throw new Error(`Installation conflicts at ${dir}. Review and restore the managed files before retrying.`);
  }
  return {
    commit: previous.commit,
    lockPath,
    removals: [{ path: skillPath, current: currentSkill }, { path: lockPath, current: currentLock }],
  };
}

function prepare({ root, repo, commit, userDir, previousUserDir, localPilot }) {
  const readSource = path => git(repo, 'cat-file', 'blob', `${commit}:${path}`);
  const skill = readSource(skillSource);
  const managed = userDir
    ? new Map([[`${userDir}/SKILL.md`, userSkill(skill)]])
    : new Map([[projectSkill, skill], [claudeSkill, skill]]);
  const lockPath = userDir ? `${userDir}/engineering-workflows.lock.json` : projectLock;
  const beforeLock = fileAt(root, lockPath);
  const previous = manifest(beforeLock, [...managed.keys()]);
  const files = Object.fromEntries([...managed].map(([path, content]) => [path, sha(content)]));
  const changes = [];
  const messages = [];
  const conflicts = [];

  for (const [path, content] of managed) {
    const current = fileAt(root, path);
    if (previous ? current === undefined || sha(current) !== previous.files[path] : current !== undefined) {
      conflicts.push(path);
    } else if (current === undefined || !current.equals(content)) {
      changes.push({ path, current, content });
    }
  }
  if (!userDir && !previous) {
    const starters = new Map([
      ['AGENTS.md', readSource('templates/AGENTS.md')],
      ['CLAUDE.md', Buffer.from('@AGENTS.md\n')],
      ['.github/pull_request_template.md', readSource('templates/pull_request_template.md')],
    ]);
    for (const [path, content] of starters) {
      if (fileAt(root, path) === undefined) {
        changes.push({ path, content });
      } else {
        messages.push(`Review existing ${path} and merge the starter guidance if needed:\n${content.toString().trimEnd()}`);
      }
    }
  }
  const nextLock = Buffer.from(`${JSON.stringify({ source: sourceId, commit, files }, null, 2)}\n`);
  if (!beforeLock?.equals(nextLock)) changes.push({ path: lockPath, current: beforeLock, content: nextLock });
  const legacy = previousUserDir && previousUserInstall(root, previousUserDir);
  if (legacy) changes.push(...legacy.removals);
  const from = previous?.commit ?? legacy?.commit ?? 'uninstalled';
  messages.unshift(`${from} -> ${commit}${localPilot ? ' (disposable local pilot)' : ''}`);
  if (conflicts.length) throw new Error(`Installation conflicts at ${conflicts.join(', ')}. Restore or move these files before retrying.`);
  for (const { path, current, content } of changes) {
    const action = content === undefined ? 'Remove' : current === undefined ? 'Add' : 'Update';
    messages.push(`${action} ${path}`);
  }
  if (!changes.length) messages.push('Already up to date.');
  return { lockPath, legacyLockPath: legacy?.lockPath, changes, messages };
}

function writeChanges(root, changes) {
  const installed = [];
  const staged = [];
  try {
    for (const change of changes) {
      const destination = join(root, change.path);
      if (change.content === undefined) {
        staged.push({ ...change, destination });
        continue;
      }
      mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
      const temporary = join(dirname(destination), `.engineering-workflows-${randomUUID()}.tmp`);
      staged.push({ ...change, destination, temporary });
      writeFileSync(temporary, change.content, { flag: 'wx', mode: 0o600 });
    }
    for (const entry of staged) {
      if (entry.temporary) renameSync(entry.temporary, entry.destination);
      else unlinkSync(entry.destination);
      installed.push(entry);
    }
  } catch (error) {
    for (const entry of installed.reverse()) {
      if (entry.current === undefined) unlinkSync(entry.destination);
      else writeFileSync(entry.destination, entry.current, { mode: 0o600 });
    }
    throw error;
  } finally {
    for (const { temporary } of staged) {
      if (temporary && lstatSync(temporary, { throwIfNoEntry: false })) unlinkSync(temporary);
    }
  }
}

export function syncWorkflow({ mode, ref, target, client, apply, localPilot }, { repo = sourceRoot, profile = homedir() } = {}) {
  if (!ref || (mode === 'project' ? !target || client : mode !== 'personal' || target || localPilot || !Object.hasOwn(clientSkillRoots, client))) {
    throw new Error(usage);
  }
  const userDir = mode === 'personal' ? `${clientSkillRoots[client]}/${userSkillName}` : undefined;
  const previousUserDir = userDir && `${clientSkillRoots[client]}/${previousUserSkillName}`;
  const root = realpathSync(userDir ? profile : target);
  if (!userDir) verifyProject(root, localPilot);
  const config = { root, repo, commit: commitFor(repo, ref), userDir, previousUserDir, localPilot };
  const preview = prepare(config);
  if (!apply || !preview.changes.length) return preview.messages;

  const mutexes = [];
  try {
    for (const path of [preview.lockPath, preview.legacyLockPath].filter(Boolean)) {
      const mutex = join(root, `${path}.installing`);
      mkdirSync(dirname(mutex), { recursive: true, mode: 0o700 });
      try {
        mkdirSync(mutex, { mode: 0o700 });
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        throw new Error('Another install is active or was interrupted. Inspect the installation before removing its .installing directory.');
      }
      mutexes.push(mutex);
    }
    const prepared = prepare(config);
    if (prepared.legacyLockPath && prepared.legacyLockPath !== preview.legacyLockPath) {
      throw new Error('A previous user install appeared during setup. Run the preview and apply again.');
    }
    writeChanges(root, prepared.changes);
    return [...prepared.messages, 'Applied. Review any project changes with git diff and git status.'];
  } finally {
    for (const mutex of mutexes.reverse()) rmdirSync(mutex);
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [mode, ...args] = process.argv.slice(2);
    if (mode === '--help') {
      console.log(usage);
    } else {
      const { values } = parseArgs({ args, options: {
        ref: { type: 'string' }, target: { type: 'string' }, client: { type: 'string' },
        apply: { type: 'boolean' }, 'local-pilot': { type: 'boolean' },
      } });
      console.log(syncWorkflow({ mode, ...values, localPilot: values['local-pilot'] }).join('\n'));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
