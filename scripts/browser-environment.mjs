export function assertBrowserExecutionEnvironment(platform = process.platform, sandbox = process.env.CODEX_SANDBOX) {
  if (platform === 'darwin' && sandbox === 'seatbelt') {
    throw new Error('Chromium startup is blocked in the macOS Codex seatbelt sandbox. Use a supported native browser or a narrowly approved browser-runner command. Keep the browser sandbox enabled.');
  }
}
