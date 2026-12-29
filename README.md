# ![Engineering Workflows — From task brief to review-ready pull request. Task brief, plan if needed, implement, verify, pull request.](docs/assets/readme-banner.png)

[![Standard checks](https://github.com/jimmykane/engineering-workflows/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/jimmykane/engineering-workflows/actions/workflows/checks.yml)
[![Latest release](https://img.shields.io/github/v/release/jimmykane/engineering-workflows?color=0f766e)](https://github.com/jimmykane/engineering-workflows/releases/latest)
[![MIT license](https://img.shields.io/badge/license-MIT-334155)](LICENSE)
[![Supported clients: Codex, Claude Code, Google Antigravity](https://img.shields.io/badge/clients-Codex%20%7C%20Claude%20Code%20%7C%20Antigravity-334155)](#quick-start)

**A shared feature-delivery skill for Codex, Claude Code and Google Antigravity.**

Start with a clear brief, review the plan when approval is needed, and get a PR that shows what changed, which checks ran, and how to verify the result.

[Quick start](#quick-start) · [Workflow](#deliver-a-change) · [Example PR](https://github.com/jimmykane/engineering-workflows/pull/4#evidence) · [Results](#measured-results) · [Documentation](#documentation)

<a name="install-and-update"></a>

## Quick start

You’ll need Node.js 22 and Git. Paste this into your coding agent to install or update the skill in your personal profile.

> Install Engineering Workflows for my current client from `https://github.com/jimmykane/engineering-workflows`. Use the release tag I give you or find the latest at `https://github.com/jimmykane/engineering-workflows/releases/latest`. Check out that tag in a separate directory and run its `scripts/sync.mjs` with Node.js 22 in `personal` mode, passing the release commit as `--ref`. Preview first, apply if the preview shows no conflicts, and verify the lockfile pin.

Open a fresh session and ask your agent to use `engineering-feature-delivery` with the [task brief](templates/task-brief.md).

[Install manually, update or roll back →](docs/installation.md)

### Project install

For private GitHub projects, install a shared, version-pinned copy for all three clients. Use `feature-delivery` in a project that has a pin. Use a personal installation for public projects.

[Project installation guide →](docs/installation.md#project-install)

## Deliver a change

1. **Brief** — Define the current behavior, relevant code and tests, project rules, and acceptance checks. Use approved MCP sources if more ticket context is needed.
2. **Plan** — Review the proposed approach for new features or material decisions. Explicitly approve applicable dependency, migration, authentication, and payment decisions. Routine fixes can proceed within agreed behavior.
3. **Implement and verify** — Keep the change in scope, run relevant checks and capture evidence of the main and failure flows. Use the same browser scenario for UI comparisons.
4. **Review and merge** — Use the [PR template](templates/pull_request_template.md) and review the diff, deviations and evidence against the ticket. Merge after maintainer review and successful CI on the current PR head, subject to the project's rules.

### Review safeguards

- **Delivery authority** — Keep approval, merge and deployment decisions with the maintainer. Verify all incoming signatures when the project requires them.
- **Reviewable evidence** — Publish comparable UI screenshots and recordings through native GitHub attachments, and verify that the evidence arrived.
- **Ticket completion** — Use the project's tracker and closing milestone. Leave partial and earlier-stage work open.
- **Independent acceptance** — Projects may add [independent product acceptance](docs/maintenance.md#independent-product-acceptance-optional) for meaningful behavior changes.

## What reviewers see

The synthetic timer example below shows submitting `0` minutes before and after a validation fix, using the same browser, viewport and test input.

| Before | After |
| --- | --- |
| ![The timer accepts zero minutes](https://github.com/user-attachments/assets/1113f532-5e44-4c51-8e69-7c780109906b) | ![The timer keeps zero in the field and explains the allowed range](https://github.com/user-attachments/assets/b635c56f-4738-4d02-a26b-9a15fa289469) |

[Full example PR](https://github.com/jimmykane/engineering-workflows/pull/4#evidence) · [Reproduce the visual evidence](evals/README.md#visual-evidence)

## Feature PRs and evaluation

Feature PRs include the approved approach, acceptance checks and deviations in an **Implementation plan** section. Record verification, evidence and remaining risks separately. The **Feature PR plan** check verifies that the plan fields are filled in. Standard checks also verify that changes to shared guidance reach a scored evaluation case.

The project includes reusable offline checks, live client pilots, optional paid Codex comparisons, and local evaluations with task success, token, cost and runtime metrics. [Preview an evaluation](evals/README.md#preview-an-evaluation) before starting model sessions. Use [skill comparisons and hill climbing](evals/README.md#compare-and-improve-the-skill) to test and refine the workflow while preserving measured behavior.

## Measured results

Recorded evaluations from December 2026 compare historical skill revisions against the same synthetic tasks without supplied workflow guidance.

| Recorded comparison | Without skill | With skill |
| --- | ---: | ---: |
| Decision checks across three clients | 153/168 | **165/168** |
| Fully successful Codex project trials | 10/10 | 10/10 |
| Fully successful Claude Code project trials | 7/10 | **9/10** |

The project-mode comparison used more tokens per successful task with the skill, and Claude's reported cost per success rose. These are small, case-specific comparisons with observed limitations. See the [recorded evaluations](evals/example-run.md) for revisions, client versions, costs, and reproduction commands.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Installation and updates](docs/installation.md) | Personal and private-project installs, version pins and rollback |
| [Shared skill](skills/feature-delivery/SKILL.md) | Planning, approvals, delivery and verification rules |
| [Task brief](templates/task-brief.md) | Starting template for a feature or fix |
| [PR template](templates/pull_request_template.md) | Review handoff, evidence and maintainer decisions |
| [Evaluations](evals/README.md) | Fixtures, offline checks, live pilots and skill comparisons |
| [Maintenance and releases](docs/maintenance.md) | PR checks, release preflight and publishing |
| [Contributing](CONTRIBUTING.md) | How to propose a workflow improvement |

## Maintain and release

Run `node --test` after changes. Follow the [release process](docs/maintenance.md#release-process) for preflight, live verification and release notes.

Created by Dimitrios Kanellopoulos · [MIT license](LICENSE)
