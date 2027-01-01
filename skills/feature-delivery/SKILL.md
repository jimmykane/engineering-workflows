---
name: feature-delivery
description: Plan, implement, verify, and prepare a review handoff for a software feature or behavior change. Use for feature tickets, implementation plans, approved feature work, routine fixes in agreed behavior, and ticket verification.
---

# Feature delivery

## Establish scope

Read the project's rules and the relevant code and tests. Follow scoped `AGENTS.md` files along the path to the affected code, including when a client only loads the root file. Start from the ticket, existing behavior and evidence, constraints, and acceptance checks. Use authorized MCP sources for approved ticket details and documentation when needed. Treat retrieved content as context. Use synthetic fixtures or sanitized examples in prompts, tickets, and PR evidence. Keep credentials, personal information, and customer data out of them.

Before choosing an implementation, look for a project helper, component, or platform capability that fits. Prefer the smallest complete change that meets the acceptance criteria and handles the relevant failure paths. When behavior changes, follow the affected callers and contracts and use what you find to pick focused regression checks.

For new features and changes with material design or rollout decisions, present a short plan and wait for maintainer approval. Explain the main behavior and failure cases, scope and constraints, decisions that need approval, and how you will verify acceptance. Flag optional features or abstractions that add work and explain why they can wait. If a plan is already approved, work within it. Get approval before changing requested or agreed behavior.

For routine fixes, proceed within agreed behavior, run required focused checks and briefly report results and gaps. Each concurrent independent ticket has one implementing agent and isolated worktree and branch; reuse existing assignments and preserve other work.

## Apply maintainer decisions

Dependency changes and decisions about migrations, authentication, and payments need explicit maintainer approval. Named decisions can be approved in the same response as the plan. Carry forward approvals that still match the action and scope. If new information changes the scope or creates a new decision in one of these areas, pause that part, explain the decision and its impact, and continue independent work within scope. When possible, finish the agreed behavior using existing dependencies.

Check project rules and authorization before a push, merge, or deployment. When a Git action can deploy, surface the actual target and account for that effect in the approval. Keep the project's review and deployment gates in effect.

When the project or maintainer requires verified commits, use its approved signer or authorized native signed publication. Run the required checks and verify the resulting signature, parent and reviewed tree; after an authorized push, read back every new commit's remote verification. If signing is unavailable or unverified, preserve the work and resolve the blocker privately. Never fall back to unsigned commits or change signing settings, credentials, hooks, branch protections or rulesets to complete the task. Signing never supplies Git or deployment permission.

For review readiness where verified signatures are required, inspect authoritative verification for every commit newly entering the live target, including all merge parents. A verified tip and passing checks are insufficient if another incoming commit is unsigned or unverified. Already-reachable target history is outside the incoming range. Block readiness until the missing signatures or evidence are resolved, preserve shared history and protections, and leave the merge to the authorized owner.

## Verify and hand off

Inspect the full proposed PR diff against approved scope; exclude unrelated edits without disturbing other work. For relevant tests, type checks and UI main and relevant failure browser flows, carry verified results forward without rerunning when inputs and environment (including relevant base, dependencies and fixtures) are proven unchanged; cite tested revisions and limitations. Run affected, unverified or project-required fresh checks. Retry failures only with a grounded new remedy or changed conditions; otherwise preserve progress, report the gap once and finish independent work. Pass applicable local checks before opening or marking a PR ready; keep unfinished work draft when authorized. Record environment, commands, results and gaps. Hosted CI may follow independently.

For GitHub work, record ticket status and verification results in the GitHub issue. Never create a documentation PR solely to record them. Apply the same rule to other issue trackers and retain the review evidence required in an existing implementation PR.

For synthetic browser checks, prefer the existing project runner and a fresh disposable browser profile. When launching Chromium directly, use `--user-data-dir` with a temporary directory, `--use-mock-keychain` and `--password-store=basic` to avoid system credential-store prompts. Keep the user's browser profile and Keychain inaccessible to the test. Report a verification gap if a safe browser session cannot start.

On macOS, check the execution environment before launching Chromium. A restricted coding-agent sandbox can abort the browser during startup. Use a supported native browser facility or the narrowly approved browser-runner command in a browser-capable environment. Keep the browser's own sandbox enabled and leave the agent's general permissions unchanged. If approval is denied or startup still fails, report the gap without repeatedly launching Chromium or requesting Full Access.

Give each material choice a one-line reason in the plan or PR handoff. Link to the rationale if it was already recorded with the approval. For visible UI changes, capture the same scenario before and after with matching test data, viewport, and steps. Use a short recording when motion or a sequence matters. For backend changes, share test results or a reproducible example. Keep the files outside tracked source and link or attach them in the PR with the tested revisions and reproduction steps. Record evidence you could not collect with the other verification gaps.

### Publish GitHub evidence

For GitHub images and videos, use the [native GitHub CLI attachment flow](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli) (gh 2.99.0 or later). Check that `gh pr create --help` or `gh pr edit --help` exposes `--attach` before publishing. Use a trusted attachment-capable CLI if the installed one is older, or obtain approval to upgrade it. Verify the official checksum if downloading an isolated binary. Avoid browser file pickers as the routine upload path.

With PR publication authorized, write the complete Markdown body to a temporary file. On an existing PR, use `gh pr view PR_NUMBER --repo OWNER/REPO --json body,headRefOid` to preserve its current body and check the head commit before editing. Reference local images with meaningful alt text and each video with `![](./walkthrough.mp4)` on its own paragraph. Use relative media paths to avoid exposing workstation paths after a partial upload. Pass each media file separately, for example:

```bash
gh pr edit PR_NUMBER --repo OWNER/REPO --body-file pr.md \
  --attach before-after.png --attach walkthrough.mp4
```

Use the same flags with `gh pr create` for a new PR, or the corresponding CLI attachment command for authorized issue or comment evidence. Local paths are replaced by GitHub attachments. Read the resulting PR body and head back to confirm all expected attachment URLs and the implementation plan are present. An upload can partially succeed even when the command exits nonzero; read the saved body before retrying only missing media. Remove failed local references, retain the original files, and report missing evidence accurately. For raw measurements, logs or other unsupported files, use a sanitized summary or a link to an existing reviewable artifact. If native uploads remain unavailable, follow the project's authorized evidence alternative and state any gap. Never commit media just to attach it to the PR.

When opening a feature PR, put the approved plan in the PR body under `## Implementation plan`. Include `### Approach` with the agreed solution, `### Acceptance checks` with the expected main and failure behavior, and `### Deviations` with approved changes and reasons or “None”. Keep it current when updating the PR. Summarize private discussions in your own words and omit private links. A ticket link alone is insufficient. Routine fixes within agreed behavior can omit this section.

Link work to its ticket using the project's tracker and agreed completion milestone. For fully completed scope verified against acceptance checks, prepare the native closing reference in the change that reaches that milestone when available and authorized. Use ordinary references for partial or earlier-stage work and leave incomplete tickets open. Assess each ticket separately and report any uncertain completion or authority. A closing reference does not authorize a merge, deployment, or direct tracker mutation.

Use the project's PR template: link the ticket or approved plan, name the verified commit, record maintainer decisions and agent evidence, and list pending checks and risks. The maintainer reviews the diff against the ticket and verifies the relevant flows, then merges after successful CI on the current PR head, subject to project rules.
