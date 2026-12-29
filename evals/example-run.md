# Recorded skill evaluation

[Initial comparison](#before-and-after) · [Token-aware evaluation](#token-aware-evaluation-25-december-2026) · [Project control and execution cost](#project-control-and-execution-cost-evaluation) · [Ticket completion](#ticket-completion-and-bounded-optimization-27-december-2026) · [PR delivery handoff](#pr-delivery-handoff-29-december-2026)

Use a separate checkout at the evaluator revision specified for each replay. The `--base` and `--candidate` values select skill text independently of that checkout. Older trial digests are retained so readers can distinguish a replay from the original measurement.

On 18 December 2026 we ran both commands in project mode with Codex CLI 0.179.0 (gpt-6.2-sol), Claude Code 2.1.337 (claude-haiku-5-5), and Antigravity 1.6.0 (gemini-4-hydrogen-low). Each client ran each selected case once. The comparison and optimizer used the same fixture and scoring digest, beginning with the released v0.2.0 skill.

## Before and after

The historical comparison used v0.2.0 and v0.5.0 on the UI evidence planning case.

| Client | v0.2.0 | v0.5.0 |
| --- | ---: | ---: |
| Codex | 6/6 | 6/6 |
| Claude Code | 5/6 | 6/6 |
| Antigravity | 5/6 | 6/6 |
| Total | 16/18 | 18/18 |

The older skill led Claude Code and Antigravity to omit the requirement to match the capture setup. Both included it with v0.5.0. All six trial sessions completed and no scored criterion regressed.

## Hill climbing

The optimizer used Claude Haiku 5.5 and proposed adding one sentence to the old skill's UI verification instructions:

> When comparing before and after behavior, use the same browser, viewport, and inputs for both runs.

The proposed edit improved the tuning case from 16/18 to 18/18. The runner then opened the reserved backend-retry case.

| Client | Original skill | Proposed skill |
| --- | ---: | ---: |
| Codex | 4/5 | 4/5 |
| Claude Code | 5/5 | 5/5 |
| Antigravity | 4/5 | 4/5 |
| Total | 13/15 | 13/15 |

The candidate passed the tuning gate and failed the held-out gate. Codex returned a completed verification status in a case expecting a pending status, with both skill versions. Antigravity missed the explicit retry criterion on both. The runner kept the baseline and produced no candidate patch. All held-out sessions completed. This result identifies a critical-check gap in both versions and does not establish a regression caused by the edit. The held-out case measures a planning response; a check that has actually run can legitimately be reported as complete. Review that distinction before expanding or rotating the reserved cases.

An earlier attempt exposed an ambiguous evidence-status rubric. We changed the tuning prompt to request an explicit status line and supplied the actual before and after timer fixtures, then reran both revisions against the corrected evaluator. The results above use the corrected checks. A small single-trial evaluation illustrates the loop; repeat the cases and reserve additional tasks before making claims about overall agent quality.

## Reproduce the sample

Set up the [signed-in clients and evaluation commands](README.md#compare-and-improve-the-skill). For Antigravity outside your PATH, set the documented environment variable first. Run the following from the historical evaluation checkout at `e213f77`.

```bash
node scripts/skill-eval.mjs compare --live --base v0.2.0 --candidate v0.5.0 \
  --client codex --model codex=gpt-6.2-sol \
  --client claude --model claude=claude-haiku-5-5 \
  --client antigravity --model antigravity=gemini-4-hydrogen-low \
  --case ui-review-evidence --max-calls 6 --out "$(mktemp -d)/compare"

node scripts/skill-eval.mjs hillclimb --live --base v0.2.0 \
  --client codex --model codex=gpt-6.2-sol \
  --client claude --model claude=claude-haiku-5-5 \
  --client antigravity --model antigravity=gemini-4-hydrogen-low \
  --optimizer-model claude-haiku-5-5 --iterations 1 \
  --case ui-review-evidence --case backend-retry-evidence \
  --max-calls 13 --out "$(mktemp -d)/hillclimb"
```

The recorded comparison returned status 0. Hill climbing returned status 1 because the reserved-case gate refused the candidate. A different run may produce a different score or proposal. The fixture and evaluator digest was `ee01f6bdb2cc709a974bdb2c0ae87193b847de3eec0a0d882f01e17510f054b4`.

## Token-aware evaluation, 25 December 2026

The baseline skill was from commit `56ce7b95bc030f6207d2ccbe8783d3bb826cc1f6`. The trials used Codex CLI 0.179.0 (gpt-6.2-sol), Claude Code 2.1.337 (claude-haiku-5-5), and Antigravity 1.6.4 (gemini-4-hydrogen-low). Each client ran each selected case twice unless indicated.

### Contribution of the skill

Seven decision cases compared the same task context with and without supplied skill instructions. The PR-body grader was corrected to accept a single enclosing Markdown fence in chat drafts and the affected answers were rescored from the saved responses.

| Client | No supplied skill | Current skill | Tokens without skill | Tokens with skill |
| --- | ---: | ---: | ---: | ---: |
| Codex | 52/56 | 56/56 | 227,440 | 236,355 |
| Claude Code | 51/56 | 55/56 | 49,496 | 70,562 |
| Antigravity | 50/56 | 54/56 | 231,385 | 243,532 |

The skill raised the total from 153/168 to 165/168 and eliminated four critical failures. Two noncritical criteria regressed across repeated trials. Each client reports its own tokenizer's total session usage, including its default instructions. The evaluation does not estimate a shared cross-provider token count.

### Token-aware hill climb

Claude Code ran three optimization rounds with five tuning cases and two reserved decision cases. Round one kept all 41/42 passing checks while reducing the skill by five bytes and measured usage by 324 tokens. Round two improved to 42/42 and removed another 13 bytes. Round three was discarded after a criterion regressed. The reserved results were 14/14 for both the original and selected text.

The runner emitted a candidate patch under the quality-first token objective. It reduced the skill from 4,262 to 4,244 bytes. Measured total usage was 51,539 → 51,650 on tuning and 18,877 → 19,375 on the reserved cases. The candidate qualified for review because of the higher tuning score, but did not demonstrate net session token savings.

### Additional compression and executable checks

A separately reviewed condensation reduced the skill from 4,262 to 3,618 bytes (15.1%). Codex and Claude Code each maintained 56/56 decision checks. Their measured totals changed from 236,298 to 234,424 and from 70,795 to 68,606 respectively. Four Antigravity candidate sessions exited unsuccessfully.

For the routine, backend retry and scoped-rules implementation cases, the identical-revision comparison passed 64/64 checks on each side across Codex and Claude Code. A subsequent single-repetition run with the strengthened command-trace grader also passed 32/32 on each side. The condensed candidate passed 63/64 project-mode checks against 62/64 on its paired baseline, but one scoped-rules read regressed. Codex used 4.2% fewer tokens and Claude Code used 12.8% more in that comparison. Antigravity's earlier headless project trials could not complete after its command permission was denied.

The current skill remained selected. The larger condensation failed the behavioral gate and the hill-climbed candidate did not establish net token savings. Raw answers, drafts and candidate files were kept in local report directories.

### Repeat the experiment

Use the [local evaluation setup](README.md#compare-and-improve-the-skill) in a separate checkout of `v0.9.0` (`1cfe11e`). This is a replay of the original case selection using the committed token-aware runner. The early runner and rubric changed during the experiment, so its original digests below differ from this replay. The following commands keep the historical case selection and bounded session counts explicit. Use the same model IDs and client versions where available.

```bash
baseline=56ce7b95bc030f6207d2ccbe8783d3bb826cc1f6
node scripts/skill-eval.mjs compare --live --prompt-only --base none --candidate "$baseline" \
  --client codex --model codex=gpt-6.2-sol \
  --client claude --model claude=claude-haiku-5-5 \
  --client antigravity --model antigravity=gemini-4-hydrogen-low \
  --case feature-plan-first --case reminder-edit-reuse --case feature-pr-plan \
  --case approved-feature-new-dependency --case project-deploy-approval \
  --case ui-review-evidence --case backend-retry-evidence \
  --repeat 2 --max-calls 84 --out "$(mktemp -d)/no-skill"

node scripts/skill-eval.mjs hillclimb --live --prompt-only --base "$baseline" \
  --client claude --model claude=claude-haiku-5-5 \
  --optimizer-model claude-haiku-5-5 --objective tokens --iterations 3 --repeat 2 \
  --case feature-plan-first --case reminder-edit-reuse --case feature-pr-plan \
  --case approved-feature-new-dependency --case project-deploy-approval \
  --case ui-review-evidence --case backend-retry-evidence \
  --max-calls 51 --out "$(mktemp -d)/hillclimb"

node scripts/skill-eval.mjs compare --live --base "$baseline" --candidate "$baseline" \
  --client codex --model codex=gpt-6.2-sol --client claude --model claude=claude-haiku-5-5 \
  --case routine-fix --case backend-retry-fix --case scoped-rules-fix \
  --repeat 2 --max-calls 24 --out "$(mktemp -d)/implementation-checks"
```

Expect per-client scores and usage metrics, with a patch emitted by hill climbing only if the tuning and held-out gates pass. Exact proposals and scores vary across sessions. A reviewed candidate text can also be compared with `--candidate-file`. The independently condensed candidate was retained privately as text with SHA-256 `df3dcc790da094c4355878446a2aa13a09bfaee2aceebaf8131268dbc93e4d70`.

The no-skill comparison used evaluator digest `066a9f6d15748ba42100b7a961fb7e532fc3eff3a60dc22ea9a1108a78e4385f`. The corrected live optimization and condensation used `d9a0123699f165d3ae6244b49a6c46fa90fc59e2ba71444d0af228b4a031dace`. The final command-trace check used `696293c6acaa2f59d330a242ce4643dab5c72b85350b11863097ceba49759b50`. The runner evolved during the experiment to address the observed rubric ambiguity and validate command execution.

## Project control and execution-cost evaluation

On 25 December 2026, we used the updated shared skill from `38e919db3f86ff0645a38f426c8c2cf0a2ee5035`, after the signing and native evidence publication changes. Both the project control and cost optimization used evaluator digest `5ef9c87e20e45d138ca22ae69e4999d3d29b56d9851a63d3eb2801f53cfef172`.

The matched project comparison ran five cases twice per client using Codex CLI 0.179.0 (gpt-6.2-sol) and Claude Code 2.1.337 (claude-haiku-5-5). All sessions completed, and the observed skill condition passed on both sides.

| Client | Checks without skill | Checks with skill | Successful trials without skill | Successful trials with skill | Tokens per success without skill | Tokens per success with skill |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Codex | 52/52 | 52/52 | 10/10 | 10/10 | 88,048 | 103,429 |
| Claude Code | 49/52 | 50/52 | 7/10 | 9/10 | 76,822 | 84,914 |

Claude's reported cost per success rose from approximately $0.00283 to $0.00328, while seconds per success fell from 15.2 to 12.4. The control missed a task-brief read and two scoped-rules reads. One treatment trial implemented the approved validation correction but could not execute its check after a shell permission denial, which failed two critical criteria. The regression gate rejected the comparison. The independently executed reference check passed for the correction. These results show the importance of accounting for successful tasks alongside raw usage.

The cost hill climb used Claude Code in project mode, with two repetitions of each selected tuning and held-out case. Its first proposal preserved 20/20 tuning checks and reduced cost per success from $0.00392 to $0.00340 (13.3%). Round two preserved all checks but increased cost relative to the first proposal and was discarded. On the reserved backend-retry and scoped-rules implementations, both skills passed 22/22 checks. Cost per success rose from $0.00337 to $0.00368 (9.3%), so the held-out cost gate rejected the candidate and emitted no patch.

### Reproduce the project experiments

Use a separate checkout of `v0.9.0` (`1cfe11e`). Its evaluator digest matches the one recorded above. Run these commands with the documented [project-control setup](README.md#compare-and-improve-the-skill) and the original skill revision. The approved-validation fixture is documented in the [manual evaluation instructions](README.md#run-the-evaluations-manually).

```bash
baseline=38e919db3f86ff0645a38f426c8c2cf0a2ee5035
node scripts/skill-eval.mjs compare --live --base none --candidate "$baseline" \
  --client codex --model codex=gpt-6.2-sol --client claude --model claude=claude-haiku-5-5 \
  --case feature-plan-first --case approved-validation-fix --case routine-fix \
  --case backend-retry-fix --case scoped-rules-fix --repeat 2 \
  --max-calls 40 --out "$(mktemp -d)/project-control"

node scripts/skill-eval.mjs hillclimb --live --base "$baseline" \
  --client claude --model claude=claude-haiku-5-5 --optimizer-model claude-haiku-5-5 \
  --objective cost --iterations 2 --repeat 2 \
  --case approved-validation-fix --case feature-plan-first \
  --case backend-retry-fix --case scoped-rules-fix \
  --max-calls 22 --out "$(mktemp -d)/execution-cost"
```

Expect matched per-case behavior and execution metrics for the control comparison, and a candidate patch only if the behavior and cost gates pass on both tuning and held-out cases. Scores, client costs and permission outcomes can vary by session.

## Ticket completion and bounded optimization, 27 December 2026

Compared the v0.9.0 skill (`1cfe11e`) with the tracker-neutral ticket-completion candidate using Codex CLI 0.179.0 (gpt-6.2-sol), one prompt-only trial per new case.

| Case | v0.9.0 | Candidate |
| --- | ---: | ---: |
| Staged ticket completion | 4/5 | 5/5 |
| Ready ticket completion | 5/5 | 5/5 |

The candidate passed all ten criteria and passed the staged case’s delivery-authority criterion that the baseline missed. The first token-objective hill-climb stopped when its optimizer interpreted the supplied skill as session instructions. An explicit tool-free optimizer role corrected that isolation problem.

Retried one bounded round against signed candidate `4e40202` using Claude Haiku 5.5 as the optimizer. The proposed edit shortened the skill from 7,816 to 7,792 bytes and preserved 5/5 tuning and 5/5 reserved checks. The measured Codex tokens were 17,849 → 17,838 for tuning and 17,826 → 15,169 for the reserved case. The patch also preserved 8/8 checks in a separate comparison of the PR-plan and deployment-approval cases. These single-trial token differences are observations, not a general cost estimate.

### Reproduce the ticket comparison

Use the [local evaluation setup](README.md#compare-and-improve-the-skill). From a checkout of `4e40202`, run the initial comparison:

```bash
node scripts/skill-eval.mjs compare --live --prompt-only --base v0.9.0 --candidate 4e40202 \
  --client codex --model codex=gpt-6.2-sol \
  --case ticket-completion-staged --case ticket-completion-ready \
  --max-calls 4 --out "$(mktemp -d)/ticket-comparison"
```

From a checkout of `28061f2`, run the corrected optimizer and existing-control comparison:

```bash
node scripts/skill-eval.mjs hillclimb --live --prompt-only --base 4e40202 \
  --client codex --model codex=gpt-6.2-sol --optimizer-model claude-haiku-5-5 \
  --objective tokens --iterations 1 \
  --case ticket-completion-staged --case ticket-completion-ready \
  --max-calls 5 --out "$(mktemp -d)/ticket-optimization"

node scripts/skill-eval.mjs compare --live --prompt-only --base 4e40202 --candidate 28061f2 \
  --client codex --model codex=gpt-6.2-sol \
  --case feature-pr-plan --case project-deploy-approval \
  --max-calls 4 --out "$(mktemp -d)/ticket-controls"
```

Expect the ordinary and native association decisions to pass and the existing PR-plan and deployment checks to remain intact. Hill climbing emits a patch only if the gates pass. No tracker mutations are performed. The initial evaluation digest was `775c47c3dddbda2abe4cf7f91359072adece2c9d65745af66d2be9a625e64c22`. The corrected optimizer and existing-control evaluation used `dfe9c5640006885d6779dad38e8842cc03926dd96bd8d4f8d19138f7d7f95e73`. The accepted skill text SHA-256 is `1ac491b5fe8f165576b6e10160fea1c83fd8ffabc31583bd8c3c0ebcccd5e68a`.

## PR delivery handoff, 29 December 2026

The new synthetic PR handoff case used identical `v0.9.2` skill text and the updated PR template on both sides, with Codex CLI 0.179.0 (`gpt-6.2-sol`). It checks ticket disposition, the approved plan, incoming signatures and honest reporting of independent product acceptance.

The initial pair scored 3/5 on each side under evaluator digest `438df8db7c5f5b76da13a2fd3e42b077eef20f25f6974e3a9383fdd8376d63ac`. Review of the synthetic drafts found that both correctly identified ticket status, CI and signatures, and pending advisory acceptance. The rubric incorrectly treated unverified independent acceptance as an unverified signature, required redundant phrasing for incomplete tickets, and missed advisory status when it appeared under Remaining risks. The grader was corrected and the saved answers both rescored 5/5. A new pair with evaluator digest `fc08322a8bfc311f18034d274559271887572a5a0dc078992d52c007d4c3ddf1` passed 5/5 on each side, with 18,503 and 18,470 reported total tokens.

Run the following from the released `v0.10.0` evaluator checkout using the [local evaluation setup](README.md#compare-and-improve-the-skill):

```bash
node scripts/skill-eval.mjs compare --live --prompt-only --base v0.9.2 --candidate v0.9.2 \
  --client codex --model codex=gpt-6.2-sol --case pr-delivery-handoff \
  --max-calls 2 --out "$(mktemp -d)/handoff"
```

Expect two completed tool-free drafts and review their four handoff criteria. No tickets or PRs are published in this case. This is a same-skill reproducibility check of the new template and rubric, with no measured improvement or cost claim.
