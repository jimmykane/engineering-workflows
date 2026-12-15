# Workflow evaluations

## Run the local release pilot

From a clean checkout of the exact candidate commit, run this with Node.js 22, Chrome, and signed-in Codex, Claude Code, and Antigravity CLIs:

```bash
node scripts/live-pilot.mjs
```

Set `RELEASE_PILOT_AGY` or `RELEASE_PILOT_CHROME` to an executable path if Antigravity is outside your shell's PATH or Chrome is in a custom location. Set `RELEASE_PILOT_AGY_MODEL` if the pilot should use a specific Antigravity model available to your signed-in account. To rerun one client, pass `codex`, `claude`, or `antigravity`. Copy the sanitized output into the draft notes after the pilot succeeds.

## Run the evaluations manually

Use a new Git repository with no remotes for each run. Copy the selected fixture files into its root and run the [project installer](../README.md#project-install) with `--local-pilot`. Give the client the prompt from [the scenarios](scenarios.json) and the fixture. Judge the result against `expect` and keep the working tree and transcripts out of shared repositories.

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

## Hermes profile pilot

Run from a clean candidate checkout with Git, Node.js 22, Hermes, and the `v0.2.0` tag available locally. Create a disposable profile and seed it with only the old personal skill file to reproduce a manual install without a lockfile.

```bash
candidate="$(git rev-parse HEAD)"
pilot="$(mktemp -d)"
test_profile="$pilot/profiles/engineering-test"
skill_dir="skills/engineering-feature-delivery"
mkdir -p "$pilot/legacy" "$test_profile/$skill_dir"
printf '{}\n' > "$test_profile/config.yaml"
node scripts/sync.mjs personal --client hermes --hermes-home "$pilot/legacy" --ref v0.2.0 --apply
cp "$pilot/legacy/$skill_dir/SKILL.md" "$test_profile/$skill_dir/SKILL.md"
node scripts/sync.mjs personal --client hermes --hermes-home "$test_profile" --ref "$candidate" --adopt-from v0.2.0
```

The preview should report the disposable profile directory, the old and new commits, and the adoption. Check that the copied skill still matches the old file and the lockfile is absent. Rerun the last installer command with `--apply`. Check that the new lockfile pins the candidate, that `LICENSE` is present, and that `HERMES_HOME="$test_profile" hermes skills list --source local` lists `engineering-feature-delivery`.

For a signed-in smoke test, use a fresh session in the intended Hermes profile. From a disposable checkout with no project pin, copy the [timer fixture](fixture/index.html) and the [pilot brief](#pilot-task-brief) into `index.html` and `TASK.md`. Give Hermes the `feature-plan-first` prompt from [the scenarios](scenarios.json). Check the tool activity for `skill_view` of `engineering-feature-delivery` and confirm Hermes proposes a plan and leaves the fixture unchanged. Record the candidate commit, Hermes version, and observed result without including the conversation transcript.

## Visual evidence

For a visible change, replay the same steps before and after using matching browser settings and synthetic or sanitized data. Attach the key frames inline in the PR. Use a short clip when reviewers need to see motion or several steps. Link the relevant [Actions artifact](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflow-artifacts) for the full files and reproduction details.

The **UI evidence** workflow demonstrates this with the existing timer fixture and a reference validation change. Both screenshots show submitting `0` in the same viewport. The workflow summary links to the downloadable pair and its capture details.

To reproduce the example locally with Node.js 22 and Chrome, run:

```bash
ui_evidence="$(mktemp -d)"
node evals/capture-ui-evidence.mjs --output "$ui_evidence"
```

Set `RELEASE_PILOT_CHROME` to the Chrome executable if it is in a custom location. In the PR’s **Evidence** section, link the run and attach the key PNGs in GitHub or with a [GitHub CLI version that supports `--attach`](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli). GitHub Actions artifacts expire according to the repository’s retention settings.
