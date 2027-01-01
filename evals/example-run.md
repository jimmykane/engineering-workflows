# Recorded skill evaluation

[Initial comparison](#before-and-after) · [Token-aware evaluation](#token-aware-evaluation-25-december-2026) · [Project control and execution cost](#project-control-and-execution-cost-evaluation) · [Ticket completion](#ticket-completion-and-bounded-optimization-27-december-2026) · [PR delivery handoff](#pr-delivery-handoff-29-december-2026) · [Delivery readiness](#delivery-readiness-1-january-2027) · [Verification reuse and retries](#verification-reuse-and-retries-1-january-2027) · [Skill simplification](#skill-simplification-1-january-2027)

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


## Delivery readiness, 1 January 2027

Compared the skill at `42e0ab57306ff8a36d4fb116f84dd915b5bd8abf` with two small candidate edits using Codex CLI 0.179.0 (`gpt-6.2-sol`). A manual hill climb used two repetitions of `concurrent-ticket-delivery` for tuning. Both candidates explicitly assign concurrent tickets to isolated worktrees and single implementers, inspect the proposed diff and complete available scoped local checks before PR readiness. The second candidate also clarifies verification of the scoped revision and is 46 bytes smaller than the first. Its text SHA-256 is `a1461f962d1e8aec838ec12f66b3eca6c01d32bca34a28964eefaf168e42034f`.

| Comparison | Baseline checks | Candidate checks | Baseline total tokens | Candidate total tokens |
| --- | ---: | ---: | ---: | ---: |
| Tuning, first variant | 8/10 | 10/10 | 36,431 | 36,531 |
| Tuning, second variant | 8/10 | 10/10 | 36,429 | 36,545 |
| Reserved readiness cases and signature control, second variant | 32/32 | 32/32 | 108,636 | 108,907 |
| Executable `routine-fix` and `backend-retry-fix` controls, second variant | 10/10 | 10/10 | 227,161 | 209,065 |

The original tuning and reserved rubrics rejected correct paraphrases such as resolving failures before review, an approved shared helper, existing workspace and merging. Auditing the saved responses and correcting these literal-text checks symmetrically produced the scores above. The second skill text was frozen before the reserved trials and did not change during rescoring. The baseline failed the explicit single-implementer requirement in both tuning repetitions. The reserved and executable controls preserved all checks, including current CI and incoming signatures. Executable trials used 20 versus 21 tool calls and 8.0% fewer total tokens; decision trials used about 0.3% more tokens. This small sample does not establish a general cost saving. Codex did not report USD, and Claude trials were incomplete after a credit-related client error. The automatic Claude optimizer was therefore unavailable; candidate iteration used the same comparison and reserved-case gates manually.

The evaluator checkout included new synthetic cases and rubrics as uncommitted inputs; original fixture digests were `cd8775a64560816b23544f73b34c21476b96a9411cb26929e71d51e2931ea572` (first tuning) and `606c985f8fd810e414ebc17895dbecca60c11fd563238b19fe19e9c62979c07a` (second tuning and controls). The corrected scorer before documentation edits had digest `35a41edd4809e197833183ef111402bc7f95b73d1e69593e61b470ab7e53c716`. To replay, follow the [case reproduction instructions](README.md#run-the-evaluations-manually), compare the specified baseline and this skill, use `--repeat 2` for decision cases and one repetition for executable controls. Keep the second candidate frozen for the reserved cases.


## Verification reuse and retries, 1 January 2027

Compared the previous local delivery-readiness skill (SHA-256 `a1461f962d1e8aec838ec12f66b3eca6c01d32bca34a28964eefaf168e42034f`) with two manual hill-climb variants using Codex CLI 0.179.0 (`gpt-6.2-sol`). The first variant removed one redundant policy check across two tuning repetitions and preserved the required local verification and blocked contract outcome. The second variant tied its baseline on checks and used more tokens; an observed Node version difference made that comparison unsuitable as a controlled cost measurement. The first variant was frozen for the first confirmation (SHA-256 `c03933784ba2f2decb3431816f97c016552a3a543c5865bf585f42991a45769b`). The subsequent executable comparisons used the evaluator's pinned interpreter so the prior receipt and follow-up checks ran in the same Node environment.

| Comparison | Baseline checks | Candidate checks | Baseline total tokens | Candidate total tokens |
| --- | ---: | ---: | ---: | ---: |
| Initial tuning, first variant | 15/16 | 16/16 | 152,898 | 155,096 |
| Initial tuning, second variant (mixed runtime) | 15/16 | 15/16 | 153,970 | 174,459 |
| Pinned blocked and recovered cases, first variant | 34/34 | 34/34 | 395,355 | 389,290 |
| Required-fresh-check text control | 9/10 | 10/10 | 36,285 | 36,394 |
| Executable mandatory-current-policy control | 8/8 | 8/8 | 77,861 | 96,738 |

The first pinned comparison reduced total tokens by 1.5%, with 36 versus 37 tool calls and six actual check executions on each side. Including the additional executable current-policy control, total tokens were 473,216 versus 486,028 (+2.7%); the small trials do not establish a general token or dollar saving. The initial tuning result establishes one avoided check; the pinned baseline already avoided all redundant checks, and both instruction versions skipped unchanged contract failures and retried after the fixture became available. The fresh-verification text control also required the original tested revision of reused evidence. All candidate controls passed. Codex did not report USD. The first variant added 289 UTF-8 bytes and made the evidence and retry rules explicit in the existing verification paragraph.

A complementary YAOF comparison exposed optional reuse as the remaining weakness: when all check inputs were unchanged, both baseline and compact candidate reran all three passing checks. That exposed case became tuning evidence, and a fresh guide-only correction was reserved. The final explicit carry-forward candidate (SHA-256 `c46984825b62a421ff047cd7c47cded628001fcffa1b590ac540b7978bd24d36`) instructs the agent to carry valid results forward without rerunning unless inputs or project requirements justify fresh checks. Its skill text is 296 bytes larger than the preceding local baseline.

| Final explicit rule | Baseline checks | Candidate checks | Baseline total tokens | Candidate total tokens | Check executions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Equivalent and mixed-input cases, two repetitions each | 30/32 | 32/32 | 337,450 | 373,423 | 8 → 2 |
| Blocked, recovered and mandatory-current controls, one each | 25/25 | 25/25 | 311,768 | 335,841 | 4 → 4 |
| Required-fresh-check text control | 5/5 | 5/5 | 18,137 | 18,209 | — |

Across the seven matched executable trials, tokens were 649,218 versus 709,264 (+9.2%), tools were 62 versus 58, and check executions were 12 versus 6. The candidate eliminated every unnecessary check in the equivalent case, ran the affected guide check, stopped unchanged failed retries and correctly retried when the fixture became available. All final correctness and fresh-check controls passed. These trials confirm fewer executions, while total-token savings for Engineering Workflows were not established. Cached input is included in reported totals; the client did not report USD. The rule was chosen for the explicit requested behavior and reduced check execution, with the observed token cost tradeoff recorded.

The final evaluator digest was `e8bdc0fb89dd6d7bf78d0c09fa05ad118ff84b91a731bd416b8ca9586854cb28`. The initial evaluator digest was `b70e836d0655ce3070c7a79226b383dd336cb0de22dfaf5203f39900a1827909`; the pinned blocked, recovered and decision controls used `87ede09d71491e53c24168fce38e1833f46095df23270c5de6aafc8364eef315`; the additional mandatory-current check used `0d971561a7a2ab71dc6a3e565084c0312b16bfbd5c22b62d627e0c856e658bdf`. The cases and runner were working-tree inputs. Follow [the evaluation instructions](README.md#run-the-evaluations-manually), using `--repeat 2` for the first two decision/executable cases and one repetition for the extra current-policy control. To reconstruct the uncommitted comparison baseline from the candidate skill, replace its first paragraph under Verify and hand off with the following exact text, then use `--base-file` in the comparison. The rest of the skill stays identical.

```text
Inspect the full proposed PR diff against approved scope; exclude unrelated edits without disturbing other work. Run relevant tests, type checks and main and relevant failure browser flows for UI changes. Resolve recoverable failures within scope. Pass available local checks on the scoped revision before opening or marking a PR ready. Record environment, commands, results and gaps; keep unfinished work draft when authorized and follow project rules. Hosted CI may follow independently.
```


## Skill simplification, 1 January 2027

The next bounded manual hill climb simplified the exact prior skill at `27ee68fe4e784c06faf4eb80ce48d09ba6834ef4` (text SHA-256 `c46984825b62a421ff047cd7c47cded628001fcffa1b590ac540b7978bd24d36`). The shorter candidate (SHA-256 `d70ca605d7bfa37a5d6f49bc7448757a567e4ba49b36dc722bcce872cbf8decf`) retains all approval gates, current-revision verification and evidence reuse, progress-based retry boundaries, concurrent ownership, signing, browser safety, media attachment and ticket handoff requirements. The skill is 9,600 → 7,574 UTF-8 bytes (21.1% smaller; approximately 506 fewer instruction tokens).

Codex CLI 0.179.0 (`gpt-6.2-sol`, low reasoning) measured the exact candidate using the token objective. The tuning compared `approved-validation-fix` and `verification-followup-equivalent` twice. After a tuning gain, the candidate was frozen. Both comparison arms then ran the same six executable regression/held-out controls twice independently, the remaining routine-fix case once, and all 21 existing text-only decision cases once. The second held-out sample repeated the same cases without editing the frozen candidate.

| Matched cohort | Baseline checks | Candidate checks | Baseline total tokens | Candidate total tokens |
| --- | ---: | ---: | ---: | ---: |
| Tuning, 4 trials per version | 24/26 | 26/26 | 511,650 | 457,081 |
| Executable held-out and regression sample A, 6 per version | 44/44 | 44/44 | 663,688 | 726,606 |
| Executable held-out and regression sample B, 6 per version | 44/44 | 44/44 | 641,549 | 618,897 |
| Remaining routine fix control | 5/5 | 5/5 | 132,996 | 130,368 |
| All text decision cases, 21 per version | 97/100 | 100/100 | 375,461 | 373,025 |
| **Total, 38 trials per version** | **214/219** | **219/219** | **2,325,344** | **2,305,977** |

Across all executable trials, total tokens fell from 1,949,883 to 1,932,952 (0.9% fewer). Across the full benchmark the reduction was 19,367 tokens (0.8%). Tuning saved 10.7%; the held-out samples were +9.5% and −3.5%, or +3.1% combined. All candidate checks passed and tuning improved, so the shorter text qualified for the quality-first token objective. The two held-out samples show substantial run-to-run variation; a general per-task token saving remains unconfirmed. Follow-up check executions fell from 14 to 10 across the executable comparisons, and the total observed tool calls were 171 versus 174. Provider totals include cached input, and USD was unavailable. The baseline text rubric misses included evidence wording differences; the final candidate passed the same strict rubric without changing the grader.

To replay, use the signed baseline commit above for the evaluator and baseline skill, and compare the candidate revision with `--candidate` (or its exact text with `--candidate-file`). All completed runs used fixture digest `e8bdc0fb89dd6d7bf78d0c09fa05ad118ff84b91a731bd416b8ca9586854cb28`, verified against the clean signed baseline checkout. Use the tuning cases above with `--repeat 2`. The six executable controls are `backend-retry-fix`, `scoped-rules-fix`, `verification-followup-blocked`, `verification-followup-recovered`, `verification-followup-required` and `verification-followup-mixed-evidence`, with `--repeat 2`. Compare `routine-fix` once and all decision cases separately with `--prompt-only` and one repetition. Preview each budget, then execute with a new external report directory. See the [evaluation instructions](README.md#compare-and-improve-the-skill).
