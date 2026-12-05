# Engineering Workflows

A versioned standard for feature delivery with Codex, Claude Code, and Google Antigravity. Use the [task brief](templates/task-brief.md) to start a conversation, the [shared skill](skills/feature-delivery/SKILL.md) to guide delivery, and the [PR template](templates/pull_request_template.md) to record evidence and decisions.

## Install and update

Use Node.js 22 and Git. Project installs also use an authenticated GitHub CLI to check the visibility of every configured fetch and push remote. The examples below use `v0.1.0`. To test a candidate before release, use its full commit SHA.

### Copy-paste setup prompt

Open an agent session in the repository you want to set up and paste this prompt. It works with checkouts in any directory.

> Set up Engineering Workflows for the current Git repository using release `v0.1.0` from `https://github.com/jimmykane/engineering-workflows`. Find the target root with `git rev-parse --show-toplevel`. Reuse a trusted local checkout of Engineering Workflows if available, or clone it into a separate directory outside the target. Fetch the release tag and run `scripts/sync.mjs` from that checkout with Node.js 22.
>
> If the target is a private GitHub repository, preview the project install and apply it if there are no conflicts. Preserve existing project rules and merge applicable installer suggestions into `AGENTS.md` and `CLAUDE.md`. If the target is public, preview and apply the personal install for this client (`codex`, `claude`, or `antigravity`). If you cannot verify which case applies, report what you need before applying changes.
>
> Verify that the installation lockfile records the commit resolved from `v0.1.0`. Summarize the changes for me to review and tell me which skill to look for in a fresh session. Leave project changes ready for review.

### Run the installer yourself

Clone `jimmykane/engineering-workflows` wherever you keep source checkouts, or reuse a trusted local checkout. Start in the target Git repository and set `workflows_repo` to the full path of the source checkout.

```bash
target_repo="$(git rev-parse --show-toplevel)"
workflows_repo="/path/to/engineering-workflows"
workflow_ref="v0.1.0"
git -C "$workflows_repo" fetch --tags origin

# Preview a private project install.
node "$workflows_repo/scripts/sync.mjs" project --target "$target_repo" --ref "$workflow_ref"
```

After reviewing the preview, apply the project install in the same shell.

```bash
node "$workflows_repo/scripts/sync.mjs" project --target "$target_repo" --ref "$workflow_ref" --apply
```

For a personal install, preview with the client you use and rerun with `--apply` after reviewing the result.

```bash
node "$workflows_repo/scripts/sync.mjs" personal --client codex --ref "$workflow_ref"
```

Project mode writes copies of the same skill for all three clients. Commit the `.agents/engineering-workflows.lock.json` pin and both client copies through the project's review process. On the first install, the tool adds starter instructions and a PR template where missing. If the project already has those files, review the suggested additions and merge them manually, including `@AGENTS.md` in an existing `CLAUDE.md` where needed. Keep local commands, branch effects, scoped rules, and approvals in the project.

The `personal` command installs the shared `engineering-feature-delivery` skill in your Codex, Claude Code, or Antigravity profile. Use it for public repositories and projects without a pin. In an adopted project, use its pinned `feature-delivery` skill. Open a fresh client session after setup. [Codex discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) · [Claude Code discovery](https://code.claude.com/docs/en/skills) · [Antigravity discovery](https://antigravity.google/docs/skills)

If you installed `personal-feature-delivery` with the original v0.1.0 installer, update your Engineering Workflows checkout and rerun the `personal` command for that client. The preview shows the name change. Applying it retires the old managed copy after checking for local edits. Update any prompts that name the old skill to use `engineering-feature-delivery`.

To update, rerun with the new tag or full commit, preview first, then apply and review the diff. The installer reads versioned files at the selected revision and stops on managed-file conflicts. Restore the last reviewed copies or move conflicting, unmanaged files before retrying. Starter files belong to the adopter after installation. Review the release notes for changes to starters and merge applicable changes manually. The installer writes locally, and the project owner decides when to commit or push.

Project mode requires private GitHub remotes. A throwaway Git checkout with zero remotes can opt in using `--local-pilot`. Keep pilot checkouts local.

## Deliver a change

1. Provide the task brief, examples of current behavior, relevant code and tests, project rules, and acceptance checks. Use approved MCP sources when the agent needs more scope or ticket context.
2. Review the plan when the work involves a new feature or material design or rollout. Explicitly approve any applicable dependency, migration, authentication, or payment decision. A single response can approve the plan and the decisions it names.
3. Let the agent implement within scope and run the applicable checks. Review the diff against the ticket and inspect the evidence, including main and failure flows for UI changes.
4. Record outstanding risks and merge after maintainer review and successful CI on the current PR head, using the project's own Git and deployment rules.

## Maintain and release

When a project exposes a general workflow problem, capture a sanitized example, add a scenario that reproduces it, and propose the fix here. Keep individual project rules in their own repositories. Review the patch and run `node --test`. For changes to workflow behavior or discovery, rerun the affected [live checks](evals/README.md).

Before tagging `v0.1.0`, verify central CI and the disposable pilot on the candidate commit. The pilot requires one complete Codex feature and a live smoke check for each of Codex, Claude Code, and Antigravity. Record the commit, client versions, and results in the release notes. Tag the reviewed commit only once the gates pass. Release later fixes with a new tag and a short account of the change and any adopter steps. Pin updates go through each adopter's normal review.
