# Contributing to Engineering Workflows

Contributions should address workflow problems that can apply across projects and coding agents.

## Propose a change

- Describe the current behavior, expected behavior, and relevant client and skill versions. Include a synthetic or sanitized example that reproduces the problem.
- Keep project-specific rules in their own repositories. Use the [shared skill](skills/feature-delivery/SKILL.md) as the canonical source and generate client copies through the installer.
- For a change to shared guidance, add or update a scored case in the [evaluations](evals/README.md). Document its fixture or setup, reproduction steps and expected result so a reviewer can run it from a fresh checkout.

## Verify and submit

From the source checkout, use Node.js 22 and run the offline suite.

```bash
node --test
```

For changes to workflow behavior or skill discovery, run the affected live checks described in the [evaluation guide](evals/README.md). Keep raw transcripts outside shared repositories and include sanitized results only.

Open a PR using the [PR template](templates/pull_request_template.md). Include the approved scope, verification, any deviations and remaining gaps. See the [maintenance guide](docs/maintenance.md) for the feature PR check and release process.
