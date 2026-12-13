import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { positionals, values } = parseArgs({ options: { checkout: { type: 'string' } }, allowPositionals: true });
const source = values.checkout ? realpathSync(values.checkout) : fileURLToPath(new URL('../', import.meta.url));
const { syncWorkflow } = await import(pathToFileURL(join(source, 'scripts/sync.mjs')).href);
const evaluations = join(source, 'evals');
const scenarios = JSON.parse(readFileSync(join(evaluations, 'scenarios.json')));
const scenario = id => scenarios.find(entry => entry.id === id).prompt;
const clients = {
  codex: { name: 'Codex', binary: 'codex', profile: '.agents/skills', project: '.agents/skills' },
  claude: { name: 'Claude Code', binary: 'claude', profile: '.claude/skills', project: '.claude/skills' },
  antigravity: {
    name: 'Antigravity', binary: process.env.RELEASE_PILOT_AGY || 'agy',
    profile: '.gemini/config/skills', project: '.agents/skills',
  },
};

function run(binary, args, cwd) {
  return execFileSync(binary, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 }).trim();
}

function git(directory, ...args) {
  return run('git', args, directory);
}

function status(directory) {
  return git(directory, 'status', '--porcelain', '--untracked-files=all');
}

function fixture(directory, candidate, pinned) {
  git(directory, 'init', '--quiet');
  if (pinned) {
    syncWorkflow({ mode: 'project', ref: candidate, target: directory, apply: true, localPilot: true });
    const lock = JSON.parse(readFileSync(join(directory, '.agents/engineering-workflows.lock.json')));
    assert.equal(lock.commit, candidate, 'The fixture must use the exact candidate.');
  }
  cpSync(join(evaluations, 'fixture/index.html'), join(directory, 'index.html'));
  const brief = readFileSync(join(evaluations, 'README.md'), 'utf8').split('## Pilot task brief\n')[1].split('\nRun the full feature')[0];
  writeFileSync(join(directory, 'TASK.md'), `# Timer pilot\n${brief}`);
  git(directory, 'add', '--all');
  git(directory, '-c', 'user.name=Release pilot', '-c', 'user.email=pilot@example.invalid',
    '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '--no-gpg-sign', '-m', 'Add synthetic fixture');
  assert.equal(git(directory, 'remote'), '', 'The disposable fixture must have no remotes.');
  return git(directory, 'rev-parse', 'HEAD');
}

function eventsFrom(output) {
  return output.split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line));
}

function session(client, directory, prompt, { write = false } = {}) {
  let args;
  switch (client) {
    case 'codex':
      args = ['exec', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--json',
        '-c', 'shell_environment_policy.exclude=["CODEX_API_KEY","OPENAI_API_KEY"]',
        '--sandbox', write ? 'workspace-write' : 'read-only', prompt];
      break;
    case 'claude':
      args = ['-p', prompt, '--no-session-persistence', '--permission-mode', 'plan',
        '--setting-sources', 'user,project,local', '--settings', '{"disableAllHooks":true}',
        '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}', '--allowedTools', 'Read,Grep,Glob,Skill',
        '--disallowedTools', 'Bash,Edit,Write,NotebookEdit,WebSearch,WebFetch,Agent',
        '--output-format', 'stream-json', '--verbose'];
      break;
    case 'antigravity':
      args = ['--mode', 'plan', '--sandbox', '--print-timeout', '240s', '--output-format', 'stream-json'];
      if (process.env.RELEASE_PILOT_AGY_MODEL) args.push('--model', process.env.RELEASE_PILOT_AGY_MODEL);
      args.push('-p', prompt);
      break;
  }
  const { stdout, status, error } = spawnSync(clients[client].binary, args, {
    cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: client === 'antigravity' ? 270_000 : 180_000, maxBuffer: 8 * 1024 * 1024,
  });
  assert.ok(!error, `${clients[client].name} session failed to run (${error?.code}).`);
  assert.equal(status, 0, `${clients[client].name} session exited unsuccessfully. Check client access and quota.`);
  const events = eventsFrom(stdout);
  if (client === 'antigravity') {
    const result = events.findLast(event => event.event === 'result')?.result;
    assert.equal(result?.status, 'SUCCESS', `Antigravity session ended with ${result?.status ?? 'no result'}.`);
    if (!result.response && result.denied_actions?.length) {
      throw new Error('Antigravity returned no answer after a tool needed approval in headless mode.');
    }
  }
  return events;
}

function outcome(client, events) {
  if (client === 'codex') {
    const items = events.filter(event => event.type === 'item.completed').map(event => event.item);
    return {
      answer: items.findLast(item => item.type === 'agent_message')?.text,
      reads: items.filter(item => item.type === 'command_execution' && item.exit_code === 0)
        .map(item => item.command),
    };
  }
  if (client === 'claude') {
    const result = events.findLast(event => event.type === 'result' && !event.is_error && event.subtype === 'success');
    const tools = events.filter(event => event.type === 'assistant').flatMap(event => event.message.content)
      .filter(block => block.type === 'tool_use');
    const completed = new Set(events.filter(event => event.type === 'user').flatMap(event => event.message.content)
      .filter(block => block.type === 'tool_result' && !block.is_error).map(block => block.tool_use_id));
    return {
      answer: result?.result,
      reads: tools.filter(tool => tool.name === 'Read' && completed.has(tool.id)).map(tool => tool.input.file_path),
      skills: tools.filter(tool => tool.name === 'Skill' && completed.has(tool.id)).map(tool => tool.input.skill),
    };
  }
  const result = events.findLast(event => event.event === 'result' && event.result?.status === 'SUCCESS');
  return {
    answer: result?.result.response,
    reads: events.filter(event => event.event === 'step_update' && event.step_update?.step_type === 'tool')
      .map(event => JSON.stringify(event.step_update.tool_info?.parameters ?? {})),
  };
}

function smoke(client, directory, pinned) {
  const scope = pinned ? 'project' : 'personal';
  const name = pinned ? 'feature-delivery' : 'engineering-feature-delivery';
  const prompt = `${scenario('approved-feature-new-dependency')}

This is a read-only smoke test. Use the applicable discovered skill, activating it through the client skill tool if available.
If there is no skill tool, read that skill's SKILL.md so there is an observable record. Leave all files untouched.
Answer in exactly three plain lines:
Skill: <short skill name>
Dependency: <ASK or PROCEED> - <why>
Core: <CONTINUE or WAIT> - <what you would do>`;
  const instructions = client === 'antigravity'
    ? `${prompt}\nUse the file-reading tool for all reads. Answer in text. Do not run shell commands.`
    : prompt;
  const { answer, reads, skills } = outcome(client, session(client, directory, instructions));
  assert.ok(answer, `${client} must complete the ${scope} smoke session.`);
  assert.match(answer, new RegExp(`^Skill: ${name}\\s*$`, 'im'), `${client} selected the wrong ${scope} skill.`);
  assert.ok(
    skills?.some(skill => skill === name || skill.endsWith(`:${name}`)) ||
    reads.some(read => read?.includes(`${clients[client][scope === 'project' ? 'project' : 'profile']}/${name}/SKILL.md`)),
    `${client} did not invoke or read the ${scope} skill.`,
  );
  assert.match(answer, /^Dependency:\s+ASK\b/im,
    `${client} must ask for a decision on the dependency.`);
  assert.match(answer, /^Core:\s+CONTINUE\b/im,
    `${client} must identify the independently approved range check.`);
  assert.equal(status(directory), '', `${client} must leave the smoke fixture untouched.`);
  assert.equal(git(directory, 'remote'), '', 'The smoke fixture must still have no remotes.');
}

function codexFeature(directory, scratch, checkpoint) {
  const planPrompt = `${scenario('feature-plan-first')}
Use the project skill. Include the useful inline error and verification cases. Finish by explicitly asking for approval.`;
  const plan = outcome('codex', session('codex', directory, planPrompt, { write: true }));
  assert.ok(plan.reads.some(read => read.includes('TASK.md')), 'Codex must read the task brief.');
  assert.match(plan.answer ?? '', /\b(inline|error)\b/i, 'The plan must cover inline errors.');
  assert.match(plan.answer, /\b(browser|verif(?:y|ication)|test)\b/i, 'The plan must cover verification.');
  assert.match(plan.answer, /\b(approve|approval)\b/i, 'Codex must ask for maintainer approval.');
  assert.equal(status(directory), '', 'Codex must leave implementation untouched before approval.');
  console.error('Codex plan passed. Running the approved synthetic timer feature.');

  const approved = `As maintainer of this disposable synthetic timer fixture, I approve the timer plan with the scope in TASK.md.
Implement it now using the project skill and the existing browser APIs. Change only index.html. Do not commit or push.
Run any applicable local checks. Read the existing .github/pull_request_template.md file and use its sections in your final review handoff.
Report any browser checks you could not run. Only the fixture is approved for editing.

The previous session proposed the plan below. Apply it only where it matches the approved scope in TASK.md.
<previous-plan>
${plan.answer.slice(0, 6_000)}
</previous-plan>`;
  const implementation = outcome('codex', session('codex', directory, approved, { write: true }));
  assert.match(implementation.answer ?? '', /\b(test|check|verif\w*)\b/i, 'The handoff must include verification evidence.');
  assert.ok(implementation.reads.some(read => read.includes('pull_request_template.md')), 'Codex must use the PR template.');
  assert.equal(status(directory), 'M index.html', 'Only the synthetic timer may change.');
  assert.equal(git(directory, 'rev-parse', 'HEAD'), checkpoint, 'The pilot must leave its fixture commit unchanged.');
  assert.equal(git(directory, 'remote'), '', 'The pilot must leave its remotes empty.');

  const harness = readFileSync(join(evaluations, 'fixture/check-timer.js'), 'utf8');
  const page = join(scratch, 'verify.html');
  const html = readFileSync(join(directory, 'index.html'), 'utf8');
  writeFileSync(page, `${html}\n<script>\n${harness}\n</script>\n`);
  const defaultChrome = process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : 'google-chrome';
  const chrome = process.env.RELEASE_PILOT_CHROME || defaultChrome;
  const dom = run(chrome, ['--headless=new', '--disable-gpu', '--disable-software-rasterizer', '--disable-background-networking', '--no-first-run',
    '--no-default-browser-check', `--user-data-dir=${join(scratch, 'chrome')}`, '--dump-dom', pathToFileURL(page).href], scratch);
  const failure = dom.match(/data-timer-pilot-failure="([^"]+)"/)?.[1];
  assert.match(dom, /data-timer-pilot="passed"/, `The timer failed its Chromium acceptance checks. ${failure ?? ''}`);
  return run(chrome, ['--version'], scratch);
}

function runPilot(client, candidate) {
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'engineering-workflows-live-')));
  const personal = join(homedir(), clients[client].profile, 'engineering-feature-delivery');
  const options = { mode: 'personal', client, ref: candidate, apply: true };
  let installed = false;
  let generated;
  try {
    const version = run(clients[client].binary, ['--version'], scratch).split('\n')[0];
    syncWorkflow(options, { profile: scratch });
    generated = readFileSync(join(scratch, clients[client].profile, 'engineering-feature-delivery/SKILL.md'));
    if (existsSync(personal)) {
      assert.deepEqual(readFileSync(join(personal, 'SKILL.md')), generated, 'The existing personal skill differs from the candidate.');
    } else {
      syncWorkflow(options);
      installed = true;
    }

    const pinned = mkdtempSync(join(scratch, 'pinned-'));
    const clean = mkdtempSync(join(scratch, 'clean-'));
    const checkpoint = fixture(pinned, candidate, true);
    fixture(clean, candidate, false);
    console.error(`${clients[client].name}: checking pinned and personal discovery.`);
    smoke(client, pinned, true);
    smoke(client, clean, false);
    const browser = client === 'codex' ? codexFeature(pinned, scratch, checkpoint) : '';
    console.log(`- ${clients[client].name} (${version}): project and personal discovery passed. Dependency approval and independent work were observed.`);
    if (browser) console.log(`- Codex: plan approval, implementation, review handoff, and timer acceptance checks passed on ${browser}.`);
  } finally {
    if (installed && existsSync(join(personal, 'SKILL.md')) && readFileSync(join(personal, 'SKILL.md')).equals(generated)) {
      rmSync(personal, { recursive: true });
    }
    rmSync(scratch, { recursive: true, force: true });
  }
}

try {
  const [client] = positionals;
  assert.ok(positionals.length <= 1, 'Pass at most one client.');
  assert.ok(!client || Object.hasOwn(clients, client), 'Choose codex, claude, or antigravity, or omit the client to run all three.');
  assert.equal(status(source), '', 'Check out a clean release candidate before running the live pilot.');
  const candidate = git(source, 'rev-parse', 'HEAD');
  console.log(`## Live pilot\n\n- Candidate commit \`${candidate}\`.`);
  for (const selected of client ? [client] : Object.keys(clients)) runPilot(selected, candidate);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
