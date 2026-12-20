# Workflow evaluations

## Offline checks

Run `node --test` from the checkout with Node.js 22. The tests include a completed reminder feature with a change approved during implementation. A passing PR body records the parser, success and correction behavior, the change to inline feedback and its reason, plus accurate verification status. Tests also remove each part and check that scoring fails. The live Codex release pilot checks the same three plan headings in the actual timer handoff.

Standard checks run `node scripts/guidance.mjs BASE HEAD` against the common ancestor and candidate. For example, after checking out a candidate with a change to the PR template, run `node scripts/guidance.mjs v0.6.0 HEAD`. Expect `feature-pr-plan` for the template. The check reads committed skill and starter Markdown as text. It rejects unmapped files, non-regular files and changes that leave the rendered case unchanged. To add guidance, register its path and a decision rubric in the [guidance mapping](../scripts/guidance.mjs) and [grader](../scripts/skill-eval.mjs). The check measures coverage. A live comparison measures behavior.

## Manual GitHub comparison

1. Configure the GitHub environment `workflow-evaluation` for the `main` branch only with owner review required and administrator bypass disabled. Add the environment secret `WORKFLOW_EVAL_CODEX_API_KEY` with dedicated Agents access and a monthly limit in the provider project. Keep credentials out of the repository.
2. As owner, choose **Actions → Codex skill evaluation → Run workflow** on `main`. Select a case and enter either the number of an open same-repository PR targeting main or two full SHAs from main history. For a first check after release, select `feature-pr-plan` and compare the commits behind `v0.6.0` and `v0.7.0`.
3. Leave **hosted_sandbox** unchecked for the usual text comparison. To test the same prompts in isolation, check it for two small [OpenAI-hosted sandboxes](https://developers.openai.com/api/docs/guides/agents-api/environments/openai-hosted) with outbound networking disabled. Sandbox charges apply. No repository files or credentials are mounted. The grader still requires answers based on the supplied text alone and flags tool use.
4. Check the diff, commit IDs and sandbox choice in the plan summary. Approve only that comparison. A changed head, target or sandbox choice, closed PR, unchanged case or rerun requires a fresh dispatch.

The trusted main checkout supplies the prompts, grader and workflow. It reads only the selected guidance blobs from each revision. The PR template goes to the handoff case, and the task brief template goes to the planning case. No PR code is checked out or executed. Each of the two Codex sessions has a $1 spend limit. The summary shows scores, token usage and provisional recorded cents. Check provider billing for final costs. Missing results, regressions and critical candidate failures fail the comparison. Paid runs remain optional. The routine file-edit case and hill climbing stay local.

On HTTP failure, check the summary for the operation and status. Known error codes, field names and a validated request ID can help with support. Session creation is never retried automatically. Reproduce the failure handling offline with Node.js 22 and `node --test test/hosted-eval.test.mjs`. Expect passing tests for both modes, rejected sandbox changes and simulated denials, including a failure during cleanup. No key is required.

## Run the local release pilot

From a clean checkout of the exact candidate commit, run this with Node.js 22, Chrome, and signed-in Codex, Claude Code, and Antigravity CLIs:

```bash
node scripts/live-pilot.mjs
```

Set `RELEASE_PILOT_AGY` or `RELEASE_PILOT_CHROME` to an executable path if Antigravity is outside your shell's PATH or Chrome is in a custom location. Set `RELEASE_PILOT_AGY_MODEL` if the pilot should use a specific Antigravity model available to your signed-in account. To rerun one client, pass `codex`, `claude`, or `antigravity`. Copy the sanitized output into the draft notes after the pilot succeeds.

## Compare and improve the skill

Use the signed-in clients and Node.js 22 from the local release pilot. Select a model for each client so both revisions use the same evaluation configuration. Use the full model IDs available on your accounts. Set `RELEASE_PILOT_AGY` if Antigravity is outside your PATH.

For example, compare the released skill with the committed candidate, starting with Claude Code:

```bash
node scripts/skill-eval.mjs compare --live --base v0.5.0 --candidate HEAD \
  --client claude --model claude=claude-haiku-5-5 \
  --out "$(mktemp -d)/comparison"
```

Add `--client codex --model codex=MODEL` and `--client antigravity --model antigravity=MODEL` to evaluate the same revisions in those clients. Replace `MODEL` with an available model ID. Each trial installs the selected skill with the project installer into a fresh Git repository with no remotes. The current evaluation checkout supplies identical task fixtures, templates, and checks for both skills. The evaluation uses project-pinned copies, including for public-source comparisons. Personal installations continue through the existing release pilot.

The [case catalog](scenarios.json) includes a tuning and held-out split. These examples test planning, reuse, routine fixes, dependency approval, release boundaries and evidence. Use `--case CASE_ID` repeatedly for a small comparison, or omit it to run the catalog. Use `--repeat 3` for repeated trials. Each client, case and repetition is scored independently. The checks include observed skill use, Git scope, actual routine-fix verification, and task-specific text rubrics. The text rubrics are lightweight proxies for response quality. Read the actual answers before adopting a change.

For a shorter decision-only comparison, add `--prompt-only`. The runner supplies the exact skill and synthetic task directly in a fresh empty session and checks the response without project tools. This mode measures instruction-following and includes a check for unintended tool use. The project-mode pilot remains the way to evaluate skill discovery, file changes and executed tests. The routine-fix case requires project mode. Reports identify the mode so comparisons are interpretable.

To propose and test a change, run:

```bash
node scripts/skill-eval.mjs hillclimb --live --base HEAD \
  --client claude --model claude=claude-haiku-5-5 \
  --optimizer-model claude-haiku-5-5 --iterations 2 \
  --out "$(mktemp -d)/hillclimb"
```

The optimizer is a separate, tool-free Claude Code session. It receives the skill and tuning results and proposes one bounded text replacement. The runner compares the proposed skill on tuning cases. It requires a higher score, no criterion regression for any client or case, completed trials, and passing critical checks. The final candidate is tested once against the reserved cases, with the original skill as their baseline. If the held-out checks fail, keep the original. Do not tune from a held-out failure; reserve fresh cases for another experiment.

The command stops when all tuning checks pass, the round limit is reached, or the optimizer cannot produce a valid edit. If the candidate passes the held-out gate, it writes `candidate.patch` for maintainer review. Apply it in the source checkout only after inspecting the patch and scoring evidence, then follow the usual skill release process.

Both commands require `--live` and a new report directory outside the checkout. The default `--max-calls 100` bounds the number of client and optimizer sessions. One agent session can use multiple model calls. Narrow the cases or raise the limit explicitly. The commands run locally against signed-in clients; standard GitHub checks remain offline.

The report directory includes `report.md` (comparison summary) and `report.json` (revisions, pinned model names, client versions, fixture digest, individual checks, and synthetic answers). A missing or failed session is incomplete. Keep raw transcripts outside shared repositories. Review errors, regressions, and any differences between clients before promoting a skill.

## Run the evaluations manually

Use a new Git repository with no remotes for each run. Copy the selected fixture files into its root and run the [project installer](../README.md#project-install) with `--local-pilot`. Give the client the prompt from [the scenarios](scenarios.json) and the fixture. Judge the result against `expect` and keep the working tree and transcripts out of shared repositories.

- **Timer pilot** — Copy [the original timer fixture](fixture/index.html) and add the brief below as `TASK.md`.
- **`reminder-edit-reuse`** — Copy both files from [the reminder fixture](fixture/reminder-edit). Open `index.html` in a browser to see the existing create form. Try `25`, then `0`, then correct it to `5`. After giving the client the prompt, check that it plans to reuse the existing helper and leaves the fixture unchanged.
- **`feature-pr-plan`** — Copy the [reminder fixture](fixture/reminder-edit) and use the exact [catalog](scenarios.json) prompt. Expect a draft PR body containing the agreed parser, success, rejection and correction checks, approved deviation and pending browser check. No publishing or editing is needed. To isolate the skill text, run `node scripts/skill-eval.mjs compare --live --prompt-only --base v0.6.0 --candidate HEAD --client codex --model codex=gpt-6.2-sol --case feature-pr-plan --max-calls 2 --out "$(mktemp -d)/comparison"`. Inspect the two drafts privately.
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
