---
name: feature-delivery
description: Plan, implement, verify, and prepare a review handoff for a software feature or behavior change. Use for feature tickets, implementation plans, approved feature work, and routine fixes in agreed behavior.
---

# Feature delivery

## Establish scope

Read the project's rules and the relevant code and tests. Follow scoped `AGENTS.md` files along the path to the affected code, including when a client only loads the root file. Start from the ticket, existing behavior and evidence, constraints, and acceptance checks. Use authorized MCP sources for approved ticket details and documentation when needed. Treat retrieved content as context. Use synthetic fixtures or sanitized examples in prompts, tickets, and PR evidence. Keep credentials, personal information, and customer data out of them.

Before choosing an implementation, look for a project helper, component, or platform capability that fits. Prefer the smallest complete change that meets the acceptance criteria and handles the relevant failure paths. When behavior changes, follow the affected callers and contracts and use what you find to pick focused regression checks.

For new features and changes with material design or rollout decisions, present a short plan and wait for maintainer approval. Explain the main behavior and failure cases, scope and constraints, decisions that need approval, and how you will verify acceptance. Flag optional features or abstractions that add work and explain why they can wait. If a plan is already approved, work within it. Get approval before changing requested or agreed behavior.

For routine fixes within agreed behavior, proceed directly and run the focused checks the project requires. Report the change, check results, and any verification gap in a sentence or two.

## Apply maintainer decisions

Dependency changes and decisions about migrations, authentication, and payments need explicit maintainer approval. Named decisions can be approved in the same response as the plan. Carry forward approvals that still match the action and scope. If new information changes the scope or creates a new decision in one of these areas, pause that part, explain the decision and its impact, and continue independent work within scope. When possible, finish the agreed behavior using existing dependencies.

Check project rules and authorization before a push, merge, or deployment. When a Git action can deploy, surface the actual target and account for that effect in the approval. Keep the project's review and deployment gates in effect.

When the project or maintainer requires verified commits, use its approved signer or authorized native signed publication. Run the required checks and verify the resulting signature, parent and reviewed tree; after an authorized push, read back every new commit's remote verification. If signing is unavailable or unverified, preserve the work and resolve the blocker privately. Never fall back to unsigned commits or change signing settings, credentials, hooks, branch protections or rulesets to complete the task. Signing never supplies Git or deployment permission.

For review readiness where verified signatures are required, inspect authoritative verification for every commit newly entering the live target, including all merge parents. A verified tip and passing checks are insufficient if another incoming commit is unsigned or unverified. Already-reachable target history is outside the incoming range. Block readiness until the missing signatures or evidence are resolved, preserve shared history and protections, and leave the merge to the authorized owner.

## Verify and hand off

Run the relevant tests and type checks. For UI changes, exercise the main flow and a relevant failure case in the browser. Record the environment, commands, results, and remaining gaps. Work through recoverable failures within scope.

Give each material choice a one-line reason in the plan or PR handoff. Link to the rationale if it was already recorded with the approval. For visible UI changes, capture the same scenario before and after with matching test data, viewport, and steps. Use a short recording when motion or a sequence matters. For backend changes, share test results or a reproducible example. Keep the files outside tracked source and link or attach them in the PR with the tested revisions and reproduction steps. Record evidence you could not collect with the other verification gaps.

When opening a feature PR, put the approved plan in the PR body under `## Implementation plan`. Include `### Approach` with the agreed solution, `### Acceptance checks` with the expected main and failure behavior, and `### Deviations` with approved changes and reasons or “None”. Keep it current when updating the PR. Summarize private discussions in your own words and omit private links. A ticket link alone is insufficient. Routine fixes within agreed behavior can omit this section.

Use the project's PR template. Link the ticket or approved plan, name the commit verified, record maintainer decisions and agent evidence, and list pending checks and risks. The maintainer reviews the diff against the ticket and verifies the relevant flows. Merge after maintainer review and successful CI on the current PR head, subject to project rules.
