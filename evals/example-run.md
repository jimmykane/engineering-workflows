# Recorded skill evaluation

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

Set up the [signed-in clients and evaluation commands](README.md#compare-and-improve-the-skill). For Antigravity outside your PATH, set the documented environment variable first. Run the following from the evaluation checkout.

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
