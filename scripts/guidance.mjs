import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { grade, promptFor } from './skill-eval.mjs';

const catalog = JSON.parse(readFileSync(new URL('../evals/scenarios.json', import.meta.url), 'utf8'));
// Only text decisions are eligible for the hosted runner. Never read a PR's case definitions.
export const decisions = catalog.filter(item => !item.projectOnly);
const shared = ['skills/feature-delivery/SKILL.md', 'templates/AGENTS.md'];
const extra = {
  'feature-pr-plan': ['templates/pull_request_template.md'],
  'pr-delivery-handoff': ['templates/pull_request_template.md'],
  'feature-plan-first': ['templates/task-brief.md'],
};
const pathsFor = id => [...shared, ...(extra[id] ?? [])];

function git(dir, ...args) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function readGuidance(dir, sha, path) {
  assert.match(sha, /^[a-f0-9]{40}$/);
  const entry = git(dir, 'ls-tree', '-z', sha, '--', path);
  assert.match(entry, /^100644 blob /, 'Expected a regular guidance file.');
  const text = git(dir, 'cat-file', 'blob', sha + ':' + path);
  assert.ok(text.trim() && Buffer.byteLength(text) <= 32768 && !/[\0\uFFFD]/.test(text), 'Invalid guidance text.');
  return text;
}

export function packet(dir, sha, id) {
  const scenario = decisions.find(item => item.id === id);
  assert.ok(scenario, 'Choose a supported decision case.');
  const guidance = pathsFor(id).map(path => path + '\n' + readGuidance(dir, sha, path)).join('\n\n');
  return promptFor(scenario, 'codex', guidance);
}

export function coverage(dir, before, after) {
  const changed = git(dir, 'diff', '--name-only', '-z', '--no-renames', before, after, '--').split('\0');
  const results = [];
  for (const path of changed.filter(file => /^(?:skills\/|templates\/).*\.md$/i.test(file) || /(^|\/)SKILL\.md$/i.test(file))) {
    const cases = decisions.filter(item => pathsFor(item.id).includes(path));
    assert.ok(cases.length, 'Changed guidance needs an evaluation case: ' + JSON.stringify(path));
    assert.notEqual(readGuidance(dir, before, path), readGuidance(dir, after, path), 'No observable guidance change.');
    for (const item of cases) {
      assert.notEqual(packet(dir, before, item.id), packet(dir, after, item.id), 'Case misses changed text.');
      const checks = grade(item, { promptOnly: true, answer: '' });
      assert.ok(checks.some(check => check.id !== 'context-only' && !check.pass), 'Expected a scored decision.');
    }
    results.push({ path, cases: cases.map(item => item.id) });
  }
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base, head] = process.argv.slice(2);
  const resolve = ref => git('.', 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  const after = resolve(head);
  const before = git('.', 'merge-base', '--all', resolve(base), after).trim();
  assert.match(before, /^[a-f0-9]{40}$/);
  const results = coverage('.', before, after);
  console.log(results.length ? JSON.stringify(results, null, 2) : 'No shared guidance changed.');
}
