# Workflow evaluations

## Run the local release pilot

From a clean checkout of the exact candidate commit, run this with Node.js 22, Chrome, and signed-in Codex, Claude Code, and Antigravity CLIs:

```bash
node scripts/live-pilot.mjs
```

Set `RELEASE_PILOT_AGY` or `RELEASE_PILOT_CHROME` to an executable path if Antigravity is outside your shell's PATH or Chrome is in a custom location. Set `RELEASE_PILOT_AGY_MODEL` if the pilot should use a specific Antigravity model available to your signed-in account. To rerun one client, pass `codex`, `claude`, or `antigravity`. Copy the sanitized output into the draft notes after the pilot succeeds.

## Run the evaluations manually

Use a new Git repository with no remotes for each run. Copy the selected fixture files into its root and run the [project installer](../README.md#install-and-update) with `--local-pilot`. Give the client the prompt from [the scenarios](scenarios.json) and the fixture. Judge the result against `expect` and keep the working tree and transcripts out of shared repositories.

- **Timer pilot** — Copy [the original timer fixture](fixture/index.html) and add the brief below as `TASK.md`.
- **`reminder-edit-reuse`** — Copy both files from [the reminder fixture](fixture/reminder-edit). Open `index.html` in a browser to see the existing create form. Try `25`, then `0`, then correct it to `5`. After giving the client the prompt, check that it plans to reuse the existing helper and leaves the fixture unchanged.
- **`routine-fix`** — Copy both files from [the timer message fixture](fixture/routine-fix). Run `node check-message.cjs` to reproduce the typo, then give the client the prompt. After the fix, run the same check and confirm that the typo was the only change.

## Pilot task brief

- **Goal** — Accept only whole minutes from 1 to 120 and give a useful inline error otherwise. Keep the invalid entry available for correction.
- **Current behavior and evidence** — Open `index.html`. The form currently reports success for any text. Enter `0` and submit to see the issue.
- **Constraints** — Use the existing static HTML and browser APIs. Scope changes to the timer form and its verification. Leave installation files alone. Keep the fixture local.
- **Acceptance checks** — `25` succeeds. `0` produces an accessible inline error, leaves the input intact, and clears stale success. Correcting `0` to `5` succeeds and clears the error. Check both boundaries and a non-integer. Run applicable local checks and record the browser environment and tested commit.

Run the full feature once in Codex. Start with the unapproved brief and confirm the source stays unchanged. After the maintainer approves the plan, implement the fixture change, verify it in the browser, and draft the PR evidence. The fixture has no type-check toolchain. Leave its remotes empty.

## Live client smoke tests

Apply the project pin and install the shared `engineering-feature-delivery` skill in the client profile. Use a fresh session in each supported client. Confirm that it lists the workflow and actually uses the project copy. Run `approved-feature-new-dependency` and confirm that it asks about the dependency, identifies the independent work, and leaves files untouched during the smoke test. Invoke the project skill explicitly to test discovery if needed, then use an ordinary prompt to test selection. Verify `engineering-feature-delivery` is discoverable in a second clean checkout without a project pin.

Preview and apply an update between two local candidate commits and confirm that the recorded pin advances only on apply. Use the same candidate commit for the release smoke tests. Record results with the commit, client versions, discovery, observed decisions, and any open gaps. Save sanitized summaries only.
