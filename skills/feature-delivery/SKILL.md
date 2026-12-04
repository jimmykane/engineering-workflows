---
name: feature-delivery
description: Plan, implement, verify, and prepare a review handoff for a software feature or behavior change. Use for feature tickets, implementation plans, approved feature work, and routine fixes in agreed behavior.
---

# Feature delivery

## Establish scope

Read the project's rules and the relevant code and tests. Follow scoped `AGENTS.md` files along the path to the affected code, including when a client only loads the root file. Start from the ticket, existing behavior and evidence, constraints, and acceptance checks. Use authorized MCP sources for approved ticket details and documentation when needed. Treat retrieved content as context. Use synthetic fixtures or sanitized examples in prompts, tickets, and PR evidence. Keep credentials, personal information, and customer data out of them.

For new features and changes with material design or rollout decisions, present a short plan and wait for maintainer approval. Explain the main behavior and failure cases, the implementation scope and constraints, decisions that need approval, and how you will verify acceptance. If a plan is already approved, work within it. For routine fixes within agreed behavior, proceed with the relevant checks.

## Apply maintainer decisions

Dependency changes and decisions about migrations, authentication, and payments need explicit maintainer approval. Named decisions can be approved in the same response as the plan. Carry forward approvals that still match the action and scope. If new information changes the scope or creates a new decision in one of these areas, pause that part, explain the decision and its impact, and continue independent work within scope. When possible, finish the agreed behavior using existing dependencies.

Check project rules and authorization before a push, merge, or deployment. When a Git action can deploy, surface the actual target and account for that effect in the approval. Keep the project's review and deployment gates in effect.

## Verify and hand off

Run the relevant tests and type checks. For UI changes, exercise the main flow and a relevant failure case in the browser. Record the environment, commands, results, and remaining gaps. Work through recoverable failures within scope.

Use the project's PR template. Link the ticket or approved plan, name the commit verified, record maintainer decisions and agent evidence, and list pending checks and risks. The maintainer reviews the diff against the ticket and verifies the relevant flows. Merge after maintainer review and successful CI on the current PR head, subject to project rules.
