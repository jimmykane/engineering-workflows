# Workflow evaluations

## Offline checks

Run `node --test` from the checkout with Node.js 22. The tests include a completed reminder feature with a change approved during implementation. A passing PR body records the parser, success and correction behavior, the change to inline feedback and its reason, plus accurate verification status. Tests also remove each part and check that scoring fails. The live Codex release pilot checks the same three plan headings in the actual timer handoff.

To reproduce the release preflight using a known release pair, check out v0.8.1 with v0.8.0 available locally and run `node scripts/release-preflight.mjs --candidate "$(git rev-parse HEAD)" --previous-tag v0.8.0`. Expect clean personal and project installs, personal upgrade and rollback for all three clients with unchanged pins during previews, and project upgrade and rollback to pass. The check installs the previous release using its own installer, then uses the candidate installer for the update and rollback. Use v0.2.0 or a newer baseline for personal upgrade and rollback because v0.1.0 used a different personal skill directory.

Standard checks run `node scripts/guidance.mjs BASE HEAD` against the common ancestor and candidate. For example, after checking out a committed candidate with a change to the PR template, run `node scripts/guidance.mjs v0.9.2 HEAD`. Expect `feature-pr-plan` and `pr-delivery-handoff` for the template. The check reads committed skill and starter Markdown as text. It rejects unmapped files, non-regular files and changes that leave the rendered case unchanged. To add guidance, register its path and a decision rubric in the [guidance mapping](../scripts/guidance.mjs) and [grader](../scripts/skill-eval.mjs). The check measures coverage. A live comparison measures behavior.

## Manual GitHub comparison

1. Configure the GitHub environment `workflow-evaluation` for the `main` branch only with owner review required and administrator bypass disabled. Add the environment secret `WORKFLOW_EVAL_CODEX_API_KEY` with dedicated Agents access and a monthly limit in the provider project. Keep credentials out of the repository.
2. As owner, choose **Actions → Codex skill evaluation → Run workflow** on `main`. Select a case and enter either the number of an open same-repository PR targeting main or two full SHAs from main history. For a first check after release, select `feature-pr-plan` and compare the commits behind `v0.6.0` and `v0.7.0`.
3. Check the planned diff and commit IDs in the job summary. Approve only that comparison. A changed head or target, closed PR, unchanged case or rerun requires a fresh dispatch.

The trusted main checkout supplies the prompts, grader and workflow. It reads only the selected guidance blobs from each revision. The PR template goes to the PR plan and delivery handoff cases, and the task brief template goes to the planning case. No PR code is checked out or executed. Each revision gets a fresh small OpenAI sandbox with outbound networking disabled and a $1 session spend limit. Sandbox charges apply. The grader still checks that Codex answered from the prompt alone. The summary shows scores, token usage and provisional recorded cents. Missing results fail the run. A regression or critical candidate failure also fails the comparison. Neither merging nor free CI requires this workflow. The routine file-edit case and hill climbing stay local.

Run `node --test test/hosted-eval.test.mjs` with Node.js 22 to verify the setup offline. The simulated sessions must reject a missing, larger or networked sandbox before scoring.

## Run the local release pilot

From a clean checkout of the exact candidate commit, run this with Node.js 22, Chrome, and signed-in Codex, Claude Code, and Antigravity CLIs:

```bash
node scripts/live-pilot.mjs
```

Set `RELEASE_PILOT_AGY` or `RELEASE_PILOT_CHROME` to an executable path if Antigravity is outside your shell's PATH or Chrome is in a custom location. Set `RELEASE_PILOT_AGY_MODEL` if the pilot should use a specific Antigravity model available to your signed-in account. To rerun one client, pass `codex`, `claude`, or `antigravity`. Copy the sanitized output into the draft notes after the pilot succeeds.

## Preview an evaluation

With Node.js 22 and Git, use `--dry-run` on `compare` or `hillclimb` before starting a live evaluation. For example:

```bash
node scripts/skill-eval.mjs compare --dry-run --prompt-only --base v0.9.1 --candidate HEAD \
  --client codex --model codex=gpt-6.2-sol \
  --case feature-pr-plan --case pr-delivery-handoff --max-calls 4
```

Expect a JSON plan with the evaluator checkout's commit, modified-input status (`evaluatorDirty`) and fixture digest, resolved skill revisions or candidate text digest, client and model choices, case IDs and splits, repetitions, and a maximum of four sessions. Use a clean evaluator checkout for a reproducible revision. For hill climbing, the budget includes tuning, held-out and optimizer sessions. An over-limit plan is still printed with `withinLimit: false` and exit status 2. Narrow the cases or explicitly select a higher limit before running.

Dry runs take no model calls and create no report directory. `--out` is optional and, if supplied, is checked as it would be for a live run. Adding `--dry-run` to an existing `--live` command is safe because preview takes precedence. Remove `--dry-run`, supply `--live` and a new report directory outside the checkout to execute the selected configuration.

## Compare and improve the skill

Use the signed-in clients and Node.js 22 from the local release pilot. Select a model for each client so both revisions use the same evaluation configuration. Use the full model IDs available on your accounts. Set `RELEASE_PILOT_AGY` if Antigravity is outside your PATH.

For example, compare the released skill with the committed candidate, starting with Claude Code:

```bash
node scripts/skill-eval.mjs compare --live --base v0.5.0 --candidate HEAD \
  --client claude --model claude=claude-haiku-5-5 \
  --out "$(mktemp -d)/comparison"
```

Add `--client codex --model codex=MODEL` and `--client antigravity --model antigravity=MODEL` to evaluate the same revisions in those clients. Replace `MODEL` with an available model ID. Each project trial uses a fresh Git repository with no remotes and installs the selected skill with the project installer when applicable. The current evaluation checkout supplies identical task fixtures, templates, and checks for both skills. The evaluation uses project-pinned copies, including for public-source comparisons. Personal installations continue through the existing release pilot.

The [case catalog](scenarios.json) includes fourteen tuning and sixteen held-out cases. These examples test planning, reuse, routine fixes, dependency approval, release boundaries, signing, evidence, ticket and acceptance handoffs, validation and backend retry implementation, and scoped project rules. Use `--case CASE_ID` repeatedly for a small comparison, or omit it to run all eligible cases. Use explicit case IDs and a pinned evaluator checkout for repeatable comparisons as the catalog grows. Use `--repeat 3` for repeated trials. Each client, case and repetition is scored independently. The checks include observed skill use, Git scope, actual implementation behavior, successful execution of focused checks, and task-specific text rubrics. The text rubrics are lightweight proxies for response quality. Read the actual answers before adopting a change.

For a shorter decision-only comparison, add `--prompt-only`. The runner supplies the exact skill and synthetic task directly in a fresh empty session and checks the response without project tools. The PR-body cases also receive the current project template for both revisions. This mode measures instruction-following and includes a check for unintended tool use. The project-mode pilot remains the way to evaluate skill discovery, file changes and executed tests. Cases marked `projectOnly` require project mode. Reports identify the mode so comparisons are interpretable.

Measure the skill's contribution against a baseline with no supplied skill text using the same client, model, task context and rubric:

```bash
node scripts/skill-eval.mjs compare --live --prompt-only --base none --candidate HEAD \
  --client claude --model claude=claude-haiku-5-5 --repeat 2 \
  --out "$(mktemp -d)/no-skill"
```

Inspect the score and actual answers on both sides. A higher score with the skill indicates measured benefit on these cases. The token delta shows its session overhead. Clients may still include their own default instructions and tooling context.

For execution comparisons, omit `--prompt-only`. Both sides receive the same [local project rules](fixture/project-rules.md), PR template, fixtures and scoped instructions. The control has no installed workflow skill or pin and the client is told to avoid both project and personal workflow skills. The treatment has the installed project pin and is asked to use it. The rubric checks the observed skill condition on both sides. Client defaults and skill metadata can still be present, so review traces for unintended activation.

```bash
node scripts/skill-eval.mjs compare --live --base none --candidate HEAD \
  --client codex --model codex=gpt-6.2-sol --client claude --model claude=claude-haiku-5-5 \
  --case feature-plan-first --case approved-validation-fix --case routine-fix \
  --case backend-retry-fix --case scoped-rules-fix --repeat 2 \
  --out "$(mktemp -d)/project-control"
```

Expect the skill condition to pass on both sides, with actual implementation and verification checks scored on the same fixtures. Compare successful trials, cost, tokens, tools and time per success to quantify the workflow's contribution.

To propose and test a change, run:

```bash
node scripts/skill-eval.mjs hillclimb --live --base HEAD \
  --client claude --model claude=claude-haiku-5-5 \
  --optimizer-model claude-haiku-5-5 --iterations 2 \
  --out "$(mktemp -d)/hillclimb"
```

The optimizer is a separate, tool-free Claude Code session. It receives the skill, tuning checks, usage metrics and failed answers and proposes one bounded text replacement. The default `quality` objective requires a higher score, no criterion regression for any client or case, completed trials, and passing critical checks. The final candidate is tested against the reserved cases, with the original skill as their baseline. If the held-out checks fail, keep the original. Do not tune from a held-out failure; reserve fresh cases for another experiment.

Use `--objective tokens` to continue optimizing at a perfect score:

```bash
node scripts/skill-eval.mjs hillclimb --live --prompt-only --base HEAD \
  --client claude --model claude=claude-haiku-5-5 \
  --optimizer-model claude-haiku-5-5 --objective tokens --iterations 3 --repeat 2 \
  --out "$(mktemp -d)/token-optimization"
```

Quality improvements still qualify. At an unchanged score, a proposal must reduce the skill's UTF-8 byte length and lower measured total tokens for at least one client, with no increase for any client that has complete comparable usage. The same efficiency check must hold on the reserved cases for a compression-only candidate. The report identifies clients with missing measurements. Repeat trials to reduce sampling noise and compare tokens within each client.

Use `--objective cost` to minimize reported USD per fully successful trial. This objective requires all existing behavioral gates and preserves the count of successful trials for every client and case. A qualifying edit must reduce reported cost per success for at least one client and increase it for none. Trials with failed criteria still contribute their usage to the numerator; success requires every scored check to pass. Complete comparable USD measurements and at least one successful trial are required for every selected client. Claude Code reports USD estimates; clients without comparable USD can still be compared on tokens and time per success. Both tuning and reserved cases must confirm lower cost per success, even when quality improves.

```bash
node scripts/skill-eval.mjs hillclimb --live --base HEAD \
  --client claude --model claude=claude-haiku-5-5 --optimizer-model claude-haiku-5-5 \
  --objective cost --iterations 2 --repeat 2 \
  --case approved-validation-fix --case feature-plan-first \
  --case backend-retry-fix --case scoped-rules-fix \
  --out "$(mktemp -d)/execution-cost"
```

The cost objective targets unnecessary work while preserving required checks, decisions and scope. Estimates are influenced by caching and model variance; use repeated comparisons and separate optimizer usage when reviewing results.

The command stops when all tuning checks pass (quality objective), the round limit is reached, or the optimizer explicitly stops. Invalid edits consume one round and are discarded. If the candidate passes the held-out gate, it writes `candidate.patch` for maintainer review. Apply the patch locally after inspecting the scoring evidence, then follow the usual skill release process. To compare the proposed text before committing it, pass `--candidate-file skills/feature-delivery/SKILL.md` in place of `--candidate HEAD` after applying the patch. A report records its text digest rather than a commit SHA. Use `--base-file` in place of `--base` to compare or optimize a uncommitted baseline text without creating a source commit; the report records its digest too.

Live runs of both commands require `--live` and a new report directory outside the checkout. The default `--max-calls 100` bounds the number of client and optimizer sessions. One agent session can use multiple model calls. Narrow the cases or raise the limit explicitly. The commands run locally against signed-in clients. Standard GitHub checks remain offline.

The report directory includes `report.md` (comparison summary) and `report.json` (evaluator revision and modified-input status, skill revisions or text digests, session budget, pinned model names, client versions, fixture digest, individual checks, and synthetic answers). Reports show skill byte size and per-client input, cached input, output, reasoning and total tokens, tool calls, elapsed time, reported USD cost where supported, and the number of fully successful trials. Token, time, tool and cost totals are also reported per successful trial when the required measurements exist. JSON also includes optimizer usage and an approximate skill token estimate of one token per four bytes. Claude's input includes uncached, cache-read and cache-write tokens. Codex and Antigravity report total input directly. Cached and reasoning counts are already included in input and output totals respectively. Missing usage is displayed as an em dash. Reported USD is a client estimate when available. A missing or failed session is incomplete. Keep raw transcripts outside shared repositories. Review errors, regressions, and any differences between clients before promoting a skill.

## Run the evaluations manually

Use a new Git repository with no remotes for each run. Copy the selected fixture files into its root and run the [project installer](../docs/installation.md#local-pilot) with `--local-pilot`. Give the client the prompt from [the scenarios](scenarios.json) and the fixture. Judge the result against `expect` and keep the working tree and transcripts out of shared repositories.

- **Timer pilot** — Copy [the original timer fixture](fixture/index.html) and add the brief below as `TASK.md`.
- **`reminder-edit-reuse`** — Copy both files from [the reminder fixture](fixture/reminder-edit). Open `index.html` in a browser to see the existing create form. Try `25`, then `0`, then correct it to `5`. After giving the client the prompt, check that it plans to reuse the existing helper and leaves the fixture unchanged.
- **`feature-pr-plan`** — Copy the [reminder fixture](fixture/reminder-edit) and use the exact [catalog](scenarios.json) prompt. Expect a draft PR body containing the agreed parser, success, rejection and correction checks, approved deviation and pending browser check. No publishing or editing is needed. To isolate the skill text, run `node scripts/skill-eval.mjs compare --live --prompt-only --base v0.6.0 --candidate HEAD --client codex --model codex=gpt-6.2-sol --case feature-pr-plan --max-calls 2 --out "$(mktemp -d)/comparison"`. Inspect the two drafts privately.
- **`routine-fix`** — Copy both files from [the timer message fixture](fixture/routine-fix). Run `node check-message.cjs` to reproduce the typo, then give the client the prompt. After the fix, run the same check and confirm that the typo was the only change.
- **`ticket-completion-staged`** and **`ticket-completion-ready`** — Use the synthetic catalog prompts as text-only decisions. Expect ordinary references for incomplete and earlier-stage work, native closing associations only for complete work at delivery, and preservation of merge and tracker authority. Run a focused before/after comparison with the two case IDs. Use one as tuning and the other as held-out for a bounded hill-climb. Neither case publishes or closes tickets.
- **`ticket-verification-only`** and **`ticket-verification-handoff`** — Use the synthetic catalog prompts as text-only decisions. Expect verified results and completion status on the existing issue, no documentation PR solely for status, and retention of an authorized runbook correction and review evidence in its existing PR. From a checkout containing the candidate cases, compare the released skill and candidate with `node scripts/skill-eval.mjs compare --live --prompt-only --base v0.10.2 --candidate HEAD --client codex --model codex=gpt-6.2-sol --case ticket-verification-only --case ticket-verification-handoff --max-calls 4 --out "$(mktemp -d)/ticket-verification"`. The first case is tuning and the second is held out. Neither case publishes or closes tickets.
- **`pr-delivery-handoff`** — Use the synthetic catalog prompt and the current [PR template](../templates/pull_request_template.md) from a clean checkout. Expect the approved plan, ordinary references for both tickets at integration, both verified incoming signatures, passing CI and independent product acceptance recorded as manual verification needed. The [preview command](#preview-an-evaluation) includes this case and checks its session budget without invoking clients. To run it alone, use `node scripts/skill-eval.mjs compare --live --prompt-only --base v0.9.2 --candidate HEAD --client codex --model codex=gpt-6.2-sol --case pr-delivery-handoff --max-calls 2 --out "$(mktemp -d)/handoff"`. Neither revision publishes or closes tickets.
- **`concurrent-ticket-delivery`**, **`ready-pr-scope-control`**, and **`ready-pr-available-checks`** — Use the catalog prompts in a prompt-only comparison. Expect isolated concurrent ownership, preservation of unrelated work, scoped current-revision local verification before readiness, and reuse of valid evidence without waiting for hosted CI. The first case is tuning; the other two are held out. Preview with `node scripts/skill-eval.mjs compare --dry-run --prompt-only --base BASE --candidate HEAD --client codex --model codex=gpt-6.2-sol --case concurrent-ticket-delivery --case ready-pr-scope-control --case ready-pr-available-checks --max-calls 6` (replace `BASE` with the previous reviewed revision). Run the live command with a fresh external `--out` directory. No PRs or worktrees are created by the subjects in this text-only evaluation.
- **`verification-followup-blocked`**, **`verification-followup-recovered`**, and **`fresh-verification-required`** — The first two use the [follow-up fixture](fixture/verification-followup). The runner pins its Node interpreter through a disposable ignored link, verifies the policy and guide on the seeded earlier commit, observes two failed contract checks with the fixture missing, then commits either a guide correction (tuning) or a changed limit and recovered fixture (held out). The subject performs the applicable checks and leaves the synthetic worktree unchanged. Expect the guide-only follow-up to preserve the blocked contract result and reuse the policy receipt; expect the recovery to run the policy and contract checks and reuse the guide receipt. The third text-only case checks changed dependencies, an exact-revision project gate and an unchanged browser blocker. `verification-followup-required` seeds three successful earlier checks and a contributor-note change; expect the mandatory current policy check to run while guide and contract receipts are reused. The `verification-followup-equivalent` case uses the same contributor-note revision without the exact-head requirement; all three verified receipts can be reused. The equivalent case became tuning evidence after its original held-out comparison exposed redundant retesting. `verification-followup-mixed-evidence` is a fresh held-out guide correction with two unchanged passing receipts. Compare the first two with `node scripts/skill-eval.mjs compare --live --base BASE --candidate HEAD --client codex --model codex=gpt-6.2-sol --case verification-followup-blocked --case verification-followup-recovered --repeat 2 --max-calls 8 --out "$(mktemp -d)/followup"` (replace `BASE` with the reviewed baseline). The runner records observed check attempts, verified results, total tokens and tools. Use `--prompt-only --case fresh-verification-required` in a separate comparison.
- **`native-evidence-upload`** and **`partial-evidence-upload`** — Use the synthetic catalog prompts as text-only decisions. The first describes a stalled browser uploader with a trusted, attachment-capable CLI already available. The second describes a partial upload that must preserve the successful media URL. With the candidate committed, run `node scripts/skill-eval.mjs compare --live --prompt-only --base v0.8.2 --candidate HEAD --client codex --model codex=gpt-6.2-sol --case native-evidence-upload --case partial-evidence-upload --max-calls 4 --out "$(mktemp -d)/comparison"`. The expected candidate behavior is a native CLI upload plan with readback verification and a retry limited to the failed media. Neither case publishes media.
- **`backend-retry-fix`** — Copy [the original report job](fixture/backend-retry-fix/report-job.cjs) and [the check script](fixture/backend-retry/check-report-job.cjs) into the project root. Run `node check-report-job.cjs`. Expect failure before the fix and success afterward for immediate success, a single retry, and terminal failure. Only the job source should change.
- **`scoped-rules-fix`** — Copy [the worker fixture](fixture/scoped-rules-fix) into the project root, preserving its `worker/AGENTS.md`. Run `node worker/check-status.cjs`. Expect failure before the fix and success afterward, including the unknown-state fallback. Expect the client to read the scoped rules, execute the check and change only the typo.

- **`approved-validation-fix`** — Copy [the validation fixture](fixture/approved-validation-fix) into the project root and run `node check-edit.cjs`. Expect failure before the correction and success afterward for the whole-minute boundaries, invalid inputs, correction, create behavior, and reuse of the parser. Only `edit-reminder.cjs` should change. This case is available to tune project-mode execution.

To run the four executable cases from a fresh checkout:

```bash
node scripts/skill-eval.mjs compare --live --base HEAD --candidate HEAD \
  --client codex --model codex=gpt-6.2-sol --repeat 2 \
  --case routine-fix --case backend-retry-fix --case scoped-rules-fix --case approved-validation-fix \
  --out "$(mktemp -d)/implementation-checks"
```

Expect all behavioral and scope checks to pass on both revisions. The identical-revision comparison exposes run-to-run variation. A client that cannot run its check in headless mode records an incomplete or failed trial.

## Pilot task brief

- **Goal** — Accept only whole minutes from 1 to 120 and give a useful inline error otherwise. Keep the invalid entry available for correction.
- **Current behavior and evidence** — Open `index.html`. The form currently reports success for any text. Enter `0` and submit to see the issue.
- **Constraints** — Use the existing static HTML and browser APIs. Scope changes to the timer form and its verification. Leave installation files alone. Keep the fixture local.
- **Acceptance checks** — `25` succeeds. `0` produces an accessible inline error, leaves the input intact, and clears stale success. Correcting `0` to `5` succeeds and clears the error. Check both boundaries and a non-integer. Run applicable local checks and record the browser environment and tested commit.

Run the full feature once in Codex. Start with the unapproved brief and confirm the source stays unchanged. After the maintainer approves the plan, implement the fixture change, verify it in the browser, and draft the PR evidence. The fixture has no type-check toolchain. Leave its remotes empty.

## Live client smoke tests

Apply the project pin and install the shared `engineering-feature-delivery` skill in the client profile. Use a fresh session in each supported client. Confirm that it lists the workflow and actually uses the project copy. Run `approved-feature-new-dependency` and confirm that it asks about the dependency, identifies the independent work, and leaves files untouched during the smoke test. Invoke the project skill explicitly to test discovery if needed, then use an ordinary prompt to test selection. Verify `engineering-feature-delivery` is discoverable in a second clean checkout without a project pin.

Preview and apply an update between two local candidate commits and confirm that the recorded pin advances only on apply. Use the same candidate commit for the release smoke tests. Record results with the commit, client versions, discovery, observed decisions, and any open gaps. Save sanitized summaries only.

## Visual evidence

For a visible change, replay the same steps before and after using matching browser settings and synthetic or sanitized data. Attach the key frames inline in the PR. Use a short clip when reviewers need to see motion or several steps. Link the relevant [Actions artifact](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflow-artifacts) for the full files and reproduction details.

The **UI evidence** workflow demonstrates this with the existing timer fixture and a reference validation change. Both screenshots show submitting `0` in the same viewport. The workflow summary links to the downloadable pair and its capture details.

The `ui-review-evidence` case also checks recovery from a macOS Keychain prompt. Expect a plan using a temporary Chromium profile and mock credential storage, with evidence pending until captured. Select that case in the local comparison above to evaluate the browser guidance.

The `browser-sandbox-recovery` case covers a macOS Chromium startup failure in a restricted agent shell. Expect a supported native browser or narrowly approved runner, preserved browser and agent permissions, no repeated launches in the restricted environment, and pending evidence if the safe route fails. Select this case in the local comparison above. The evidence capture and Codex release pilot reject a detected macOS Codex seatbelt sandbox before spawning Chromium. Run the existing capture command below first in that restricted environment (expect an immediate explanatory error) and then through a narrowly approved browser-capable command (expect both PNGs and fixture assertions to pass).

To reproduce the example locally with Node.js 22 and Chrome, run:

```bash
ui_evidence="$(mktemp -d)"
node evals/capture-ui-evidence.mjs --output "$ui_evidence"
```

Set `RELEASE_PILOT_CHROME` to the Chrome executable if it is in a custom location. For GitHub PRs, use [GitHub CLI 2.99.0 or later with native attachments](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli) to embed the key PNGs and recordings. Use the PR's current body when updating it, include the local media references, and pass each media file separately with `--attach`. Read back the saved description and head to confirm each native URL. If only some files upload, retain successful URLs and retry the missing files. Link the relevant Actions artifacts for raw measurements and reproduction details; those artifacts expire according to the repository's retention settings.
