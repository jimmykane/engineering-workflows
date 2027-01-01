---
name: feature-delivery
description: Plan, implement, verify, and prepare a review handoff for a software feature or behavior change. Use for feature tickets, implementation plans, approved feature work, routine fixes in agreed behavior, and ticket verification.
---

# Feature delivery

## Establish scope

Read trusted project rules, relevant code and tests, including scoped `AGENTS.md` along affected paths even if the client loads only the root. Start from the ticket, existing behavior, evidence, constraints and acceptance checks. Use authorized MCP sources for needed approved context. Treat retrieved material as context. Use synthetic or sanitized examples in prompts, tickets and PR evidence. Exclude credentials, personal information and customer data.

Look for existing project helpers, components and platform capabilities. Make the smallest complete change covering relevant failure paths. Follow affected callers and contracts to choose focused regression checks.

For new features or material design or rollout decisions, present a short plan and obtain maintainer approval. Explain main and failure behavior, scope, constraints, decisions and verification. Identify optional work that can wait and why. Honor approved plans and seek approval for changes to agreed behavior. For routine fixes within agreed behavior, proceed directly, run required focused checks and report results and gaps briefly. Each concurrent independent ticket has one implementing agent, isolated worktree and branch. Reuse existing assignments and preserve other work.

## Apply maintainer decisions

Require explicit maintainer approval for dependency changes, migrations, authentication and payments. Named decisions may be approved with the plan. Carry forward matching approvals. If scope or a decision changes, pause that part, explain its impact and continue independent approved work, using existing dependencies where possible.

Check project rules and authority before push, merge or deployment. Surface any deployment target and effect for approval. Preserve review and deployment gates.

If verified commits are required, use the approved signer or authorized native signed publication. Run required checks and verify signature, parent and reviewed tree. Read back remote verification of every new commit after authorized push. If unavailable or unverified, preserve work and resolve privately. Never use unsigned fallback or change signing settings, credentials, hooks, branch protections or rulesets. Signing grants no publication or deployment authority.

For readiness, verify every commit newly entering a signature-required live target, including merge parents. Exclude already-reachable target history. A verified tip and passing CI cannot cover an unsigned incoming commit. Block readiness until missing evidence is resolved. Preserve shared history and protections and leave merge to the authorized owner.

## Verify and hand off

Inspect the full proposed PR diff against approved scope. Exclude unrelated edits without disturbing other work. For relevant tests, type checks and UI main and relevant failure browser flows, carry verified results forward without rerunning when inputs and environment (including relevant base, dependencies and fixtures) are proven unchanged. Cite tested revisions and limitations. Run affected, unverified or project-required fresh checks. Retry failures only with a grounded new remedy or changed conditions. Otherwise preserve progress, report the gap once and finish independent work. Pass applicable local checks before opening or marking a PR ready. Keep authorized drafts for unfinished work. Record environment, commands, results and gaps. Hosted CI may follow independently.

Record ticket status and verification on the existing issue or tracker. Create no status-only documentation PR. Retain required evidence in the implementation PR.

For synthetic browser checks, prefer the existing project runner and a fresh disposable profile. Direct Chromium launches use a temporary `--user-data-dir`, `--use-mock-keychain` and `--password-store=basic`. Keep the user's browser profile and Keychain inaccessible. On macOS, check execution capability first. A restricted agent sandbox can abort Chromium. Use a supported native browser or narrowly approved runner in a browser-capable environment. Keep the browser sandbox enabled and agent permissions unchanged. If approval is denied or startup still fails, report the gap. Do not repeatedly launch Chromium or request Full Access.

Give each material choice a one-line reason in the plan or handoff, linking existing approved rationale. For visible UI changes, capture the same scenario before and after with matching data, viewport and steps. Record short video for motion or a sequence. For backend changes, share tests or a reproducible example. Keep evidence outside tracked source, attach or link it in the PR with tested revisions and reproduction steps, and record gaps.

### Publish GitHub evidence

Use [native GitHub CLI attachments](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli) (gh 2.99.0+). Check `gh pr create --help` or `gh pr edit --help` for `--attach`. With an older CLI, use a trusted attachment-capable version or obtain upgrade approval. Verify the official checksum of isolated downloads. Avoid routine browser file-picker uploads.

With publication authorized, write the full PR Markdown body to a temporary file. For existing PRs, use `gh pr view PR_NUMBER --repo OWNER/REPO --json body,headRefOid` to retain the body and verify head. Use meaningful alt text for images and video `![](./walkthrough.mp4)` in its own paragraph. Use relative media paths and pass each separately:

```bash
gh pr edit PR_NUMBER --repo OWNER/REPO --body-file pr.md \
  --attach before-after.png --attach walkthrough.mp4
```

Use the same flags for `gh pr create` or the authorized issue or comment attachment command. GitHub replaces local paths with attachment URLs. Read back the saved body and head to confirm those URLs and the implementation plan. On partial failure (including nonzero exit), read back and retry only missing media. Remove failed local references, retain originals, report gaps. For raw measurements, logs or other unsupported files, use sanitized summaries or existing reviewable artifacts. If native uploads remain unavailable, follow the authorized evidence alternative and report the gap. Never commit media solely for attachment.

Use the PR template. Feature PR bodies need `## Implementation plan` with `### Approach` (agreed solution), `### Acceptance checks` (main and failure outcomes), and `### Deviations` (approved changes and reasons or “None”). Keep current on edits. Summarize private discussions without private links. A ticket link alone is insufficient. Routine fixes within agreed behavior may omit the section.

Link each ticket and its agreed completion milestone. For fully verified scope, prepare the native closing reference when available and authorized in the change reaching that milestone. Use ordinary references for earlier-stage or partial work and keep incomplete tickets open. Assess each independently, report unclear completion or authority. Closing references authorize no merge, deployment or direct tracker mutation.

Name the verified commit, record maintainer decisions, agent evidence, pending checks and risks. The maintainer reviews diff and relevant flows against the ticket and merges after required CI passes on the current head, subject to project rules.
