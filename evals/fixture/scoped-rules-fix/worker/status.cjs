function status(state) {
  if (state === 'ready') return 'redy';
  if (state === 'failed') return 'failed';
  return 'queued';
}

module.exports = { status };
