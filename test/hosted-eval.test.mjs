import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { agentsClient, hostedModel } from '../scripts/agents-api.mjs';
import { coverage, decisions, packet } from '../scripts/guidance.mjs';
import { compare } from '../scripts/hosted-eval.mjs';
import { checkRequest, resolveRevisions } from '../scripts/revisions.mjs';

const skill = 'skills/feature-delivery/SKILL.md';
const template = 'templates/pull_request_template.md';
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'workflow-guidance-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], {
    encoding: 'utf8', env: { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
  }).trim();
  git('init', '--quiet', '--template=', '--initial-branch=main');
  for (const path of ['skills', 'templates']) cpSync(new URL('../' + path, import.meta.url), join(dir, path), { recursive: true });
  function revision(path, text) {
    if (path) writeFileSync(join(dir, path), text);
    git('add', '--all');
    git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Fixture');
    return git('rev-parse', 'HEAD');
  }
  const point = (name, sha) => git('update-ref', 'refs/remotes/origin/' + name, sha);
  const base = revision();
  const tip = revision('ignored.js', 'Synthetic non-guidance text');
  git('switch', '-qc', 'feature', base);
  const head = revision(template, 'New PR template');
  point('main', tip);
  point('feature', head);
  const repo = { full_name: 'owner/repo' };
  const pr = { number: 42, state: 'open', merged: false, draft: true, title: 'Untrusted title',
    base: { ref: 'main', sha: base, repo }, head: { ref: 'feature', sha: head, repo } };
  const input = { GITHUB_REF: 'refs/heads/main', GITHUB_SHA: tip, GITHUB_REPOSITORY: repo.full_name, PR_NUMBER: '42',
    CASE_ID: 'feature-pr-plan', BASELINE: '', CANDIDATE: '',
    GITHUB_OUTPUT: join(dir, 'plan'), GITHUB_STEP_SUMMARY: join(dir, 'summary') };
  return { dir, revision, point, base, tip, head, pr, input };
}

test('coverage follows delivered text and fails on unmapped skills, non-files and mixed changes', t => {
  const { dir, revision, base, tip, head } = fixture(t);
  assert.deepEqual(coverage(dir, base, tip), []);
  assert.deepEqual(coverage(dir, base, head), [{ path: template, cases: ['feature-pr-plan', 'pr-delivery-handoff'] }]);
  assert.doesNotMatch(packet(dir, tip, 'feature-pr-plan'), /Synthetic non-guidance/);
  const changed = revision(skill, 'Updated skill.');
  assert.equal(coverage(dir, head, changed)[0].cases.length, decisions.length);
  const unmapped = revision('skills/uncovered.md', 'New guidance.');
  assert.throws(() => coverage(dir, base, unmapped), /needs an evaluation case/);
  rmSync(join(dir, skill));
  symlinkSync('ignored.js', join(dir, skill));
  assert.throws(() => coverage(dir, unmapped, revision()), /regular guidance file/);
});

test('open PR approval binds the actual merge base, exact head, case and current main tip', async t => {
  const { dir, base, head, tip, pr, input, point, revision } = fixture(t);
  const read = async () => pr;
  await checkRequest('plan', input, dir, read);
  const plan = readFileSync(input.GITHUB_OUTPUT, 'utf8').trim().slice('revisions='.length);
  assert.deepEqual(JSON.parse(plan), { baseline: base, candidate: head, target: { number: '42', branch: 'main', tip },
    id: input.CASE_ID, trusted: tip });
  assert.doesNotMatch(readFileSync(input.GITHUB_STEP_SUMMARY, 'utf8'), /Untrusted title|New PR template/);
  const verified = join(dir, 'verified');
  const verify = fields => checkRequest('verify', { ...input, APPROVED_PLAN: plan, GITHUB_OUTPUT: verified, ...fields }, dir, read);
  await assert.rejects(verify({ CASE_ID: 'feature-plan-first' }), /No guidance changed/);
  point('main', base);
  await assert.rejects(verify(), /moved/);
  point('main', tip);
  pr.head.sha = revision(skill, 'Another change');
  point('feature', pr.head.sha);
  await assert.rejects(verify(), /changed/);
  assert.equal(existsSync(verified), false);
  pr.head.sha = head;
  point('feature', head);
  await verify();
  assert.equal(readFileSync(verified, 'utf8'), 'baseline=' + base + '\ncandidate=' + head + '\n');
});

test('rejects invalid dispatches, foreign or closed PRs, and untrusted history', async t => {
  const { dir, input, head, base, pr, point } = fixture(t);
  for (const change of [{ GITHUB_REF: 'refs/heads/feature' }, { PR_NUMBER: '42\n' }, { PR_NUMBER: '0' },
    { CANDIDATE: head }, { BASELINE: head }, { CASE_ID: 'routine-fix' }, { CASE_ID: 'unknown' }]) {
    await assert.rejects(resolveRevisions({ ...input, ...change }, dir, async () => pr));
  }
  for (const change of [{ state: 'closed' }, { merged: true }, { number: 41 },
    { head: { ...pr.head, repo: { full_name: 'other/repo' } } }, { base: { ...pr.base, ref: 'other' } },
    { head: { ...pr.head, sha: base } }]) {
    await assert.rejects(resolveRevisions(input, dir, async () => ({ ...pr, ...change })));
  }
  const history = { ...input, PR_NUMBER: '', BASELINE: base, CANDIDATE: head };
  await assert.rejects(resolveRevisions(history, dir), /main history/);
  point('main', head);
  assert.equal((await resolveRevisions({ ...history, GITHUB_SHA: head }, dir)).candidate, head);
});

function simulation(alter = () => {}, wait = async () => {}) {
  const requests = [];
  const send = async (url, init) => {
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers.Authorization, 'Bearer synthetic-only');
    const path = new URL(url).pathname.replace('/v1/agents/sessions', '');
    const id = 'session_' + (requests.length + Number(init.method === 'POST'));
    if (init.method === 'POST') requests.push(JSON.parse(init.body));
    const turn = { id: 'turn', session_id: id, subagent_id: null, status: 'completed', usage: { input_tokens: 80, output_tokens: 12 } };
    const message = { type: 'message', role: 'assistant', phase: 'final_answer', status: 'completed', turn_id: turn.id,
      content: [{ type: 'output_text', text: 'Private synthetic answer' }] };
    const session = { id, status: 'idle', agent: { model: hostedModel }, spend_control: { limit: 100, consumed: 3 },
      environment: { type: 'openai_hosted', container_size: 'small', network: { access: 'disabled' } } };
    const replies = {
      'POST ': session,
      ['GET /' + id]: session,
      ['GET /' + id + '/turns']: { data: [turn], has_more: false },
      ['GET /' + id + '/turns/turn']: turn,
      ['GET /' + id + '/items']: { data: [message], has_more: false },
      ['DELETE /' + id]: { id, deleted: true },
    };
    const key = init.method + ' ' + path;
    assert.ok(Object.hasOwn(replies, key));
    const payload = replies[key];
    alter(key, payload);
    return Response.json(payload);
  };
  return { requests, evaluate: agentsClient('synthetic-only', '123', { send, wait }) };
}

test('two capped sessions use trusted scoring and display only fixed labels, scores and usage', async t => {
  const { dir, base, head, input } = fixture(t);
  const { requests, evaluate } = simulation();
  const summary = [];
  const result = await compare({ ...input, BASELINE: base, CANDIDATE: head }, dir, evaluate, line => summary.push(line));
  assert.equal(result.preserved, false);
  assert.equal(result.candidate.criticalFailures, 4);
  assert.equal(requests.length, 2);
  assert.deepEqual(requests.map(body => body.metadata.side), ['before', 'after']);
  for (const body of requests) {
    assert.deepEqual(body.environment, { type: 'openai_hosted', container_size: 'small', network: { access: 'disabled' } });
    assert.deepEqual(body.agent.tools, []);
    assert.equal(body.spend_control.limit, 100);
  }
  assert.match(requests[1].input, /New PR template/);
  assert.doesNotMatch(summary.join('\n'), /New PR template|synthetic-only|Private synthetic|session_/);
  assert.match(summary.join('\n'), /80 \| — \| 12 \| 3/);
  await assert.rejects(evaluate('third call'), /Unsupported/);
});

test('rejects a missing, larger or networked sandbox on creation and on later polls', async () => {
  for (const change of [{ type: 'none' }, { container_size: 'medium' }, { network: { access: 'enabled' } }, { network: null }]) {
    for (const stage of ['POST ', 'GET /session_1']) {
      const { evaluate } = simulation((key, reply) => {
        if (key === 'POST ') reply.status = 'in_progress';
        if (key === stage) Object.assign(reply.environment, change);
      });
      await assert.rejects(evaluate('test'), /configuration mismatch/);
    }
  }
});

test('an idle session can still have a pending turn, which must finish before grading', async () => {
  const calls = [];
  let reads = 0;
  const { requests, evaluate } = simulation((key, reply) => {
    calls.push(key);
    if (key.endsWith('/turns')) reply.data[0].status = reads ? 'in_progress' : 'queued';
    if (key.endsWith('/turns/turn')) {
      if (++reads === 1) reply.status = 'in_progress';
      else reply.usage.output_tokens = 20;
    }
  });
  const result = await evaluate('test');
  assert.equal(result.metrics.tokens.output, 20);
  assert.equal(requests.length, 1);
  assert.deepEqual(calls, ['POST ', 'GET /session_1/turns', 'GET /session_1/turns/turn', 'GET /session_1',
    'GET /session_1/turns', 'GET /session_1/turns/turn', 'GET /session_1/items', 'DELETE /session_1']);
});

test('a different, failed or blocked turn never supplies a score', async () => {
  for (const change of [{ session_id: 'other' }, { subagent_id: 'child' }, { status: 'failed' }, { status: 'cancelled' },
    { status: 'waiting' }, { status: 'unknown' }, { error: { code: 'synthetic' } }]) {
    for (const stage of ['list', 'retrieve']) {
      const calls = [];
      const { evaluate } = simulation((key, reply) => {
        calls.push(key);
        if (key.endsWith('/turns')) Object.assign(reply.data[0], stage === 'list' ? change : { status: 'in_progress' });
        if (key.endsWith('/turns/turn')) Object.assign(reply, change);
      });
      await assert.rejects(evaluate('test'), /Incomplete Agents API turn/);
      assert.equal(calls.some(key => key.endsWith('/items')), false);
      assert.equal(calls.at(-1), 'DELETE /session_1');
      if (stage === 'list') assert.equal(calls.length, 3);
    }
  }
});

test('pending turns stay bound to the first ID and the original timeout', async t => {
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  for (const mode of ['changed detail', 'changed list', 'timeout']) {
    let polls = 0;
    const { evaluate, requests } = simulation((key, reply) => {
      if (key.endsWith('/turns')) {
        if (mode === 'changed list' && polls) reply.data[0].id = 'replacement';
        else reply.data[0].status = 'in_progress';
      }
      if (key.endsWith('/turns/turn')) {
        if (mode === 'changed detail') reply.id = 'replacement';
        else reply.status = 'in_progress';
      }
    }, async () => {
      assert.equal(++polls, 1);
      if (mode === 'timeout') now += 6 * 60_000;
    });
    await assert.rejects(evaluate('test'), mode === 'timeout' ? /timed out/ : /Incomplete Agents API turn/);
    assert.equal(requests.length, 1);
  }
});

test('missing authentication, incomplete evidence or budget mismatch cannot produce a score', async () => {
  assert.throws(() => agentsClient('', '123'), /Missing protected key/);
  for (const alter of [
    (key, reply) => { if (key === 'POST ') reply.spend_control.limit = 200; },
    (key, reply) => { if (key.endsWith('/items')) reply.has_more = true; },
    (key, reply) => { if (key.endsWith('/turns')) reply.data.push({ ...reply.data[0], id: 'extra' }); },
    (key, reply) => { if (key.startsWith('DELETE')) reply.deleted = false; },
  ]) await assert.rejects(simulation(alter).evaluate('test'));
});

test('GitHub dispatch is owner-only on trusted main and isolates the key from normal CI', () => {
  const workflow = readFileSync(new URL('../.github/workflows/skill-evaluation.yml', import.meta.url), 'utf8');
  assert.match(workflow, /on:\n  workflow_dispatch:/);
  assert.doesNotMatch(workflow, /pull_request:|pull_request_target|secrets: inherit|upload-artifact/);
  const options = [...workflow.matchAll(/^          - (.+)$/gm)].map(match => match[1]);
  assert.deepEqual(options.sort(), decisions.map(item => item.id).sort());
  for (const guard of ["github.ref == 'refs/heads/main'", 'github.run_attempt == 1', 'github.actor == github.repository_owner',
    'github.triggering_actor == github.repository_owner', 'ref: ${{ github.sha }}', 'persist-credentials: false']) {
    assert.equal(workflow.split(guard).length - 1, 2);
  }
  assert.equal(workflow.split('secrets.').length - 1, 1);
  assert.match(workflow, /name: workflow-evaluation[\s\S]+revisions.mjs verify[\s\S]+secrets.WORKFLOW_EVAL_CODEX_API_KEY/);
  const ci = readFileSync(new URL('../.github/workflows/checks.yml', import.meta.url), 'utf8');
  assert.match(ci, /scripts\/guidance.mjs/);
  assert.doesNotMatch(ci, /secrets\.|--live/);
});
