# Engineering Workflows

A private, versioned standard for feature delivery with Codex, Claude Code, and Google Antigravity. Use the [task brief](templates/task-brief.md) to start a conversation, the [shared skill](skills/feature-delivery/SKILL.md) to guide delivery, and the [PR template](templates/pull_request_template.md) to record evidence and decisions.

## Install and update

Use Node.js 22 and Git. Project installs also use an authenticated GitHub CLI to check the visibility of every configured fetch and push remote. Run the installer from a trusted checkout of this repository, and fetch tags explicitly before choosing one. Examples use `v0.1.0` once tagged. To test a candidate before release, use its full commit SHA.

```bash
gh repo clone jimmykane/engineering-workflows
cd engineering-workflows
git fetch --tags

# Preview a private project install. Add --apply after reviewing the output.
node scripts/sync.mjs project --target ../your-private-repo --ref v0.1.0
node scripts/sync.mjs project --target ../your-private-repo --ref v0.1.0 --apply

# Preview a personal install. Add --apply after reviewing the output.
node scripts/sync.mjs personal --client codex --ref v0.1.0
```

Project mode writes copies of the same skill for all three clients. Commit the `.agents/engineering-workflows.lock.json` pin and both client copies through the project's review process. On the first install, the tool adds starter instructions and a PR template where missing. If the project already has those files, review the suggested additions and merge them manually, including `@AGENTS.md` in an existing `CLAUDE.md` where needed. Keep local commands, branch effects, scoped rules, and approvals in the project.

Personal mode accepts `codex`, `claude`, or `antigravity`. It installs `personal-feature-delivery` in that client's profile. Use the personal copy for public repositories and projects without a pin. In an adopted project, use its `feature-delivery` skill. Open a fresh client session after installing either copy. [Codex discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) · [Claude Code discovery](https://code.claude.com/docs/en/skills) · [Antigravity discovery](https://antigravity.google/docs/skills)

To update, rerun with the new tag or full commit, preview first, then apply and review the diff. The installer reads versioned files at the selected revision and stops on managed-file conflicts. Restore the last reviewed copies or move conflicting, unmanaged files before retrying. Starter files belong to the adopter after installation. Review the release notes for changes to starters and merge applicable changes manually. The installer writes locally, and the project owner decides when to commit or push.

Keep the source and copies private. A throwaway Git checkout with zero remotes can opt in using `--local-pilot`. Do not add a remote to that checkout.

## Deliver a change

1. Provide the task brief, examples of current behavior, relevant code and tests, project rules, and acceptance checks. Use approved MCP sources when the agent needs more scope or ticket context.
2. Review the plan when the work involves a new feature or material design or rollout. Explicitly approve any applicable dependency, migration, authentication, or payment decision. A single response can approve the plan and the decisions it names.
3. Let the agent implement within scope and run the applicable checks. Review the diff against the ticket and inspect the evidence, including main and failure flows for UI changes.
4. Record outstanding risks and merge after maintainer review and successful CI on the current PR head, using the project's own Git and deployment rules.

## Maintain and release

When a project exposes a general workflow problem, capture a sanitized example, add a scenario that reproduces it, and propose the fix here. Keep individual project rules in their own repositories. Review the patch and run `node --test`. For changes to workflow behavior or discovery, rerun the affected [live checks](evals/README.md).

Before tagging `v0.1.0`, verify central CI and the disposable pilot on the candidate commit. The pilot requires one complete Codex feature and a live smoke check for each of Codex, Claude Code, and Antigravity. Record the commit, client versions, and results in the release notes. Tag the reviewed commit only once the gates pass. Release later fixes with a new tag and a short account of the change and any adopter steps. Pin updates go through each adopter's normal review.
