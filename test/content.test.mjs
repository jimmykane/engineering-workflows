import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const skill = 'skills/feature-delivery/SKILL.md';
const docs = ['AGENTS.md', 'README.md', 'CONTRIBUTING.md', 'docs/installation.md', 'docs/maintenance.md',
  'evals/README.md', 'evals/example-run.md', skill, 'templates/task-brief.md', 'templates/pull_request_template.md'];
const read = path => readFileSync(new URL(path, root), 'utf8');

test('canonical skill meets portable discovery metadata requirements', () => {
  const match = /^---\nname: ([a-z0-9]+(?:-[a-z0-9]+)*)\ndescription: ([^\n]+)\n---\n/.exec(read(skill));
  assert.ok(match, 'Expected name and description in skill frontmatter');
  assert.equal(match[1], basename(dirname(skill)));
  assert.ok(match[1].length <= 64);
  assert.ok(match[2].length <= 1024);
});

test('documentation links resolve to files and section anchors', () => {
  for (const doc of docs) {
    for (const [, href] of read(doc).matchAll(/\[[^\]\n]+\]\(([^ )]+)\)/g)) {
      if (href.startsWith('https://')) continue;
      const target = new URL(href, new URL(doc, root));
      assert.ok(existsSync(target), `${doc} links to missing ${href}`);
      if (target.hash) {
        const headings = [...readFileSync(target, 'utf8').matchAll(/^#{1,6} (.+)$/gm)]
          .map(([, heading]) => heading.toLowerCase().replace(/[^a-z0-9 -]/g, '').replaceAll(' ', '-'));
        assert.ok(headings.includes(target.hash.slice(1)), `${doc} links to missing anchor ${href}`);
      }
    }
  }
});

test('evaluation cases contain independent prompts and expected observations', () => {
  const scenarios = JSON.parse(read('evals/scenarios.json'));
  const ids = new Set(scenarios.map(({ id }) => id));
  assert.equal(ids.size, scenarios.length);
  for (const { id, prompt, expect } of scenarios) {
    assert.match(id, /^[a-z]+(?:-[a-z]+)+$/);
    assert.ok(prompt.length > 0);
    assert.ok(expect.length >= 2 && expect.every(observation => observation.length > 0));
  }
});
