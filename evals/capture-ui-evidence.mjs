import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { output: { type: 'string' } } });
assert.ok(values.output, 'Provide --output with a directory for the evidence.');
const output = resolve(values.output);
const readFixture = path => readFileSync(new URL(`./fixture/${path}`, import.meta.url), 'utf8');
const original = readFixture('index.html');
const validator = readFixture('reminder-edit/parse-whole-minutes.js');
const error = 'Enter a whole number from 1 to 120.';
const width = 760;
const height = 280;
const defaultChrome = process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'google-chrome';
const chrome = process.env.RELEASE_PILOT_CHROME || defaultChrome;

const improved = `${original}
<script>
${validator}
const inlineError = document.createElement('p');
inlineError.id = 'minutes-error';
inlineError.setAttribute('role', 'alert');
form.append(inlineError);
minutes.setAttribute('aria-describedby', inlineError.id);
form.addEventListener('submit', () => {
  const invalid = parseWholeMinutes(minutes.value) === null;
  minutes.setAttribute('aria-invalid', String(invalid));
  inlineError.textContent = invalid ? ${JSON.stringify(error)} : '';
  if (invalid) status.textContent = '';
});
</script>`;

function capture(scratch, name, html, expectedStatus, expectedError) {
  const page = join(scratch, `${name}.html`);
  const image = join(scratch, `${name}.png`);
  writeFileSync(page, `${html}
<script>
minutes.value = '0';
form.requestSubmit();
if (minutes.value === '0' && status.textContent === ${JSON.stringify(expectedStatus)} &&
    (document.getElementById('minutes-error')?.textContent ?? '') === ${JSON.stringify(expectedError)}) {
  document.documentElement.dataset.evidence = 'passed';
}
</script>`);

  const dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--disable-software-rasterizer',
    '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
    '--host-resolver-rules=MAP * ~NOTFOUND', `--user-data-dir=${join(scratch, name)}`,
    `--window-size=${width},${height}`, '--force-device-scale-factor=1', `--screenshot=${image}`,
    '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });
  assert.match(dom, /data-evidence="passed"/, `The ${name} fixture did not show the expected result.`);
  const png = readFileSync(image);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), width);
  assert.equal(png.readUInt32BE(20), height);
  return png;
}

const scratch = mkdtempSync(join(tmpdir(), 'engineering-ui-evidence-'));
try {
  const before = capture(scratch, 'before', original, 'Timer set for 0 minutes.', '');
  const after = capture(scratch, 'after', improved, '', error);
  assert.ok(!before.equals(after), 'The screenshots must show different states.');
  const cwd = fileURLToPath(new URL('../', import.meta.url));
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
  const browser = execFileSync(chrome, ['--version'], { encoding: 'utf8', timeout: 30_000 }).trim();
  mkdirSync(output, { recursive: true });
  for (const name of ['before.png', 'after.png']) copyFileSync(join(scratch, name), join(output, name));
  writeFileSync(join(output, 'README.md'), [
    '# Timer validation example',
    '',
    `- Fixture commit \`${commit}\`.`,
    `- ${browser}, ${width} × ${height} viewport.`,
    '- Reproduction step — Enter `0` and submit both forms.',
    '- Before — The original timer accepts `0`.',
    '- After — The same timer shows an inline error and keeps the entry for correction.',
    '',
  ].join('\n'));
  console.log(`Captured timer evidence in ${output}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
