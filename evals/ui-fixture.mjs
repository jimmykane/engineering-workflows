import { readFileSync } from 'node:fs';

const readFixture = path => readFileSync(new URL(`./fixture/${path}`, import.meta.url), 'utf8');
const original = readFixture('index.html');
const validator = readFixture('reminder-edit/parse-whole-minutes.js');
const error = 'Enter a whole number from 1 to 120.';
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

export { original, improved, error };
