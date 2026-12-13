import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const source = fileURLToPath(new URL('../', import.meta.url));
const repo = 'jimmykane/engineering-workflows';
const profiles = { codex: '.agents/skills', claude: '.claude/skills', antigravity: '.gemini/config/skills' };

function run(binary, args, cwd, showProgress = false) {
  return execFileSync(binary, args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', showProgress ? 'inherit' : 'pipe'],
  }).trimEnd();
}

function requireCheck(workflow, candidate) {
  const [check] = JSON.parse(run('gh', ['run', 'list', '--repo', repo, '--workflow', workflow,
    '--branch', 'main', '--event', 'push', '--commit', candidate, '--limit', '1',
    '--json', 'headSha,status,conclusion,url'], source));
  assert.ok(check?.headSha === candidate && check.status === 'completed' && check.conclusion === 'success',
    `GitHub ${workflow} must pass for ${candidate} on main.`);
  return check.url;
}

function runPilot(client, checkout, signal) {
  return new Promise((resolve, reject) => {
    const child = execFile(process.execPath, [join(source, 'scripts/live-pilot.mjs'), client, '--checkout', checkout], { cwd: checkout, signal },
      (error, stdout) => error ? reject(error) : resolve(stdout.trimEnd()));
    child.stderr.pipe(process.stderr, { end: false });
  });
}

function preparePath(root, path) {
  let current = root;
  for (const segment of relative(root, path).split(sep)) {
    current = join(current, segment);
    const existing = lstatSync(current, { throwIfNoEntry: false });
    if (existing) assert.ok(existing.isDirectory(), `Expected a regular directory at ${current}.`);
    else mkdirSync(current, { mode: 0o700 });
  }
}

export async function withCandidateSkill(personal, generated, pilot) {
  // Keep the original outside the client's skill discovery directory and on the same filesystem.
  const backup = join(dirname(dirname(personal)), '.engineering-workflows-release-pilot');
  const saved = join(backup, 'original');
  const staged = join(backup, 'candidate');
  try {
    mkdirSync(backup, { mode: 0o700 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(`Another pilot is active or was interrupted. Inspect ${backup} before retrying.`);
  }
  let moved = false;
  let installed;
  try {
    const original = lstatSync(personal, { throwIfNoEntry: false });
    if (original) {
      assert.ok(original.isDirectory(), `Expected a regular skill directory at ${personal}.`);
      if (readFileSync(join(personal, 'SKILL.md')).equals(readFileSync(join(generated, 'SKILL.md')))) return await pilot();
    }
    cpSync(generated, staged, { recursive: true });
    const candidateDirectory = statSync(staged);
    if (original) {
      renameSync(personal, saved);
      moved = true;
    }
    renameSync(staged, personal);
    installed = candidateDirectory;
    return await pilot();
  } finally {
    const current = lstatSync(personal, { throwIfNoEntry: false });
    if (installed && current) {
      assert.ok(current.dev === installed.dev && current.ino === installed.ino,
        `The pilot skill directory changed. Inspect ${backup} for the original before retrying.`);
      renameSync(personal, staged);
    }
    if (moved) {
      assert.ok(!lstatSync(personal, { throwIfNoEntry: false }),
        `Could not restore the personal skill. Your original is backed up at ${saved}.`);
      renameSync(saved, personal);
    }
    rmSync(backup, { recursive: true, force: true });
  }
}

function pilotEvidence(output, candidate) {
  const header = `## Live pilot\n\n- Candidate commit \`${candidate}\`.\n`;
  assert.ok(output.startsWith(header), 'Expected live pilot evidence for the candidate commit.');
  return output.slice(header.length);
}

async function main(signal) {
  const { values } = parseArgs({ options: {
    'release-tag': { type: 'string' }, 'previous-tag': { type: 'string' }, candidate: { type: 'string' },
  } });
  const tag = values['release-tag'];
  assert.match(tag ?? '', /^v\d+\.\d+\.\d+$/, 'Provide a release tag, such as --release-tag v0.3.0.');
  const candidate = run('git', ['rev-parse', '--verify', '--end-of-options', `${values.candidate ?? 'HEAD'}^{commit}`], source);
  const checks = requireCheck('checks.yml', candidate);
  const preflight = requireCheck('release-preflight.yml', candidate);
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'engineering-workflows-prepare-')));
  try {
    const checkout = join(scratch, 'candidate');
    run('git', ['clone', '--quiet', '--no-checkout', '--no-hardlinks', source, checkout], source);
    run('git', ['checkout', '--quiet', '--detach', candidate], checkout);
    const args = ['scripts/release-preflight.mjs', '--release-tag', tag, '--candidate', candidate];
    if (values['previous-tag']) args.push('--previous-tag', values['previous-tag']);
    const notes = run(process.execPath, args, checkout, true).split('\n## Maintainer review\n')[0].trimEnd();
    assert.ok(notes.includes(`- Candidate commit \`${candidate}\`.`), 'Expected preflight notes for the candidate commit.');
    const { syncWorkflow } = await import(pathToFileURL(join(checkout, 'scripts/sync.mjs')).href);
    const home = realpathSync(homedir());
    const results = await Promise.allSettled(Object.entries(profiles).map(async ([client, root]) => {
      const path = join(root, 'engineering-feature-delivery');
      syncWorkflow({ mode: 'personal', client, ref: candidate, apply: true }, { profile: scratch });
      signal.throwIfAborted();
      preparePath(home, join(home, root));
      const output = await withCandidateSkill(join(home, path), join(scratch, path),
        () => runPilot(client, checkout, signal));
      const notes = pilotEvidence(output, candidate);
      console.error(`Live pilot passed for ${client}.`);
      return notes;
    }));
    const evidence = results.map(result => {
      if (result.status === 'rejected') throw result.reason;
      return result.value;
    });
    console.log([notes,
      `- [Standard checks](${checks}) and [Release preflight](${preflight}) passed on GitHub.`,
      '', '## Live pilot', '', ...evidence, '',
    ].join('\n'));
    console.error(`Ready to tag ${candidate} as ${tag}.`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const controller = new AbortController();
  const interrupt = () => controller.abort(new Error('Release preparation was interrupted.'));
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  try {
    await main(controller.signal);
  } catch (error) {
    console.error(controller.signal.reason?.message || error.stderr?.trim() || error.message);
    process.exitCode = 1;
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
  }
}
