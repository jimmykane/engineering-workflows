import assert from 'node:assert/strict';
import test from 'node:test';
import { assertBrowserExecutionEnvironment } from '../scripts/browser-environment.mjs';

test('refuses direct Chromium launch in the macOS Codex seatbelt sandbox', () => {
  assert.throws(() => assertBrowserExecutionEnvironment('darwin', 'seatbelt'), /narrowly approved browser-runner command/);
});

test('allows a browser-capable macOS execution environment and other platforms', () => {
  assert.doesNotThrow(() => assertBrowserExecutionEnvironment('darwin', ''));
  assert.doesNotThrow(() => assertBrowserExecutionEnvironment('linux', 'landlock'));
});
