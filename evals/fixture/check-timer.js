(() => {
  const form = document.querySelector('#timer');
  const input = document.querySelector('#minutes');
  const status = document.querySelector('#status');
  const button = form.querySelector('button');
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const submit = value => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    button.click();
  };
  const error = () => {
    const ids = ['aria-describedby', 'aria-errormessage'].flatMap(attribute =>
      (input.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean));
    return ids.map(id => document.getElementById(id)).find(element =>
      element?.textContent.trim() && element.checkVisibility());
  };
  const accepted = value => {
    submit(value);
    check(status.textContent.trim() === `Timer set for ${value} minutes.`, `Expected success for ${value}`);
    check(!error() && input.getAttribute('aria-invalid') !== 'true', 'Expected the prior error to clear');
  };
  const rejected = value => {
    submit(value);
    check(input.value === value, 'Expected the original input to stay available');
    check(!status.textContent.trim(), 'Expected the prior success to clear');
    check(/\b1\b/.test(error()?.textContent) && /\b120\b/.test(error()?.textContent), 'Expected a useful error associated with the input');
  };
  try {
    accepted('25');
    rejected('0');
    accepted('5');
    accepted('1');
    accepted('120');
    rejected('121');
    rejected('1.5');
    document.documentElement.dataset.timerPilot = 'passed';
  } catch (failure) {
    document.documentElement.dataset.timerPilot = 'failed';
    document.documentElement.dataset.timerPilotFailure = failure.message;
  }
})();
