# Agent instructions

- Keep `skills/feature-delivery/SKILL.md` as the shared source. Generate client copies through the installer.
- Run `node --test` after changes. Use [the pilot](evals/README.md) for workflow behavior and discovery changes.
- Keep examples and evaluation evidence synthetic or sanitized.
- Keep this repository private until the maintainer authorizes publication. Publish the source under the [MIT license](LICENSE).
- Use personal installs for public projects. Verify that every fetch and push remote points to a private GitHub repository before distributing project copies.
- Apply the maintainer's approved scope and review decisions. Use [the release process](README.md#maintain-and-release) for updates to this standard.

## Code Review Rules

- For each new or changed evaluation, check that a reviewer can run it from a fresh checkout. The evaluation should identify the fixture or explain how to set it up, provide the steps to run it, and state what result to expect. Flag any gaps that prevent reproduction.
