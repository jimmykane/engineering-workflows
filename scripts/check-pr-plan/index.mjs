import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const headings = ['Approach', 'Acceptance checks', 'Deviations'];

export function planFields(body = '') {
  const fields = {};
  let inside = false;
  let section;
  let fence;
  for (const raw of body.replace(/<!--[\s\S]*?(?:-->|$)/g, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (fence) {
      if (line.startsWith(fence)) fence = undefined;
      continue;
    }
    const marker = line.match(/^(?:`{3,}|~{3,})/)?.[0];
    if (marker) { fence = marker; continue; }
    if (/^#{1,2}\s/.test(line)) {
      inside = /^##\s+implementation plan$/i.test(line);
      section = undefined;
    } else if (inside && /^###\s/.test(line)) {
      section = headings.find(name => line.slice(3).trim().toLowerCase() === name.toLowerCase());
    } else if (section && line) {
      const value = line.replace(/^[-*]\s+/, '').trim();
      if (/^(?:todo|tbd|pending|n\/?a|\.\.\.|\[.*\])\.?$/i.test(value)) continue;
      if (section !== 'Deviations' && /^(?:none|no changes)\.?$/i.test(value)) continue;
      if (/\p{L}/u.test(value)) fields[section] = [fields[section], value].filter(Boolean).join(' ');
    }
  }
  return fields;
}

export function missingFields(pr) {
  const feature = /^feat(?:ure)?(?:\([^)]+\))?!?:/i.test(pr.title)
    || /^feature\//i.test(pr.head?.ref) || pr.labels?.some(label => /^(?:feature|enhancement)$/i.test(label.name));
  const body = pr.body ?? '';
  if (!feature && !/^##\s+implementation plan\s*$/im.test(body)) return [];
  const fields = planFields(body);
  return headings.filter(name => !fields[name]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  if (!pr) throw new Error('Expected a pull_request event.');
  const missing = missingFields(pr);
  if (missing.length) {
    console.error('Fill in ## Implementation plan in the PR body. Add a ### heading and content for each missing field.');
    console.error(missing.join(', '));
    process.exitCode = 1;
  }
}
