# Engineering Workflows

A versioned standard for feature delivery with Codex, Claude Code, and Google Antigravity. Use the [task brief](templates/task-brief.md) to start a conversation, the [shared skill](skills/feature-delivery/SKILL.md) to guide delivery, and the [PR template](templates/pull_request_template.md) to record evidence and decisions.

Created by Dimitrios Kanellopoulos.

## Install and update

Start with a personal install to add the workflow to your own client profile, including when you work in public repositories. Use a project install when a private GitHub repository needs a shared, reviewed pin.

Use Node.js 22 and Git. The examples below use `v0.2.0`. To test a candidate before release, use its full commit SHA.

### Copy-paste setup prompt

Open an agent session and paste this prompt. For a project install, open the session in the target repository and ask for a project pin.

> Set up Engineering Workflows using release `v0.2.0` from `https://github.com/jimmykane/engineering-workflows`. Reuse a trusted local checkout of Engineering Workflows if available, or clone it into a directory separate from the current project.
>
> Fetch the selected tag from `origin`, resolve its exact `refs/tags/<tag>^{commit}` ref to a full commit SHA, and create a temporary detached Git worktree at that commit. Stop if any of these steps fail. Run `scripts/sync.mjs` from that worktree with Node.js 22 and pass the resolved SHA as `--ref` for both preview and apply.
>
> Use a personal install for this client (`codex`, `claude`, or `antigravity`) by default. If I ask for a project pin, find the target root with `git rev-parse --show-toplevel` and verify that every fetch and push remote points to a private GitHub repository before using project mode. If you cannot verify a remote, tell me what you need before applying project changes. Preview the selected install and apply it if there are no conflicts. For a project install, preserve existing project rules and merge applicable installer suggestions into `AGENTS.md` and `CLAUDE.md`.
>
> Verify that the installation lockfile records the resolved commit, then remove the temporary worktree. Summarize the changes and tell me which skill to look for in a fresh session, using the name in the installed `SKILL.md`. Leave project changes ready for review.

### Run the installer yourself

Clone `jimmykane/engineering-workflows` wherever you keep source checkouts, or reuse a trusted local checkout. Set `workflows_repo` to the full path of the source checkout. The setup block fetches the selected tag and opens its commit in a temporary Git worktree for either install mode.

```bash
workflows_repo="/path/to/engineering-workflows"
workflow_tag="v0.2.0"
git -C "$workflows_repo" fetch origin tag "$workflow_tag" &&
  workflow_commit="$(git -C "$workflows_repo" rev-parse --verify "refs/tags/${workflow_tag}^{commit}")" &&
  workflow_checkout="$(mktemp -d)" &&
  git -C "$workflows_repo" worktree add --detach "$workflow_checkout" "$workflow_commit"
```

#### Personal install

Once setup succeeds, preview in the same shell. Replace `codex` with `claude` or `antigravity` for those clients. Rerun with `--apply` after reviewing the result.

```bash
node "$workflow_checkout/scripts/sync.mjs" personal --client codex --ref "$workflow_commit"
```

Open a fresh client session to use `engineering-feature-delivery` in projects without a pin. In an adopted project, use its pinned `feature-delivery` skill. [Codex discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) · [Claude Code discovery](https://code.claude.com/docs/en/skills) · [Antigravity discovery](https://antigravity.google/docs/skills)

#### Project install

Project mode requires a private GitHub `origin` and uses an authenticated GitHub CLI to verify that every configured fetch and push remote is private. Once setup succeeds, go to the target Git repository in the same shell and preview the install.

```bash
target_repo="$(git rev-parse --show-toplevel)" &&
  node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$workflow_commit"
```

After reviewing the preview, apply the project install in the same shell.

```bash
node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$workflow_commit" --apply
```

Project mode writes copies of the same skill for all three clients. Commit the `.agents/engineering-workflows.lock.json` pin and both skill directories through the project's review process. On the first install, the tool adds starter instructions and a PR template where missing. If the project already has those files, review the suggested additions and merge them manually, including `@AGENTS.md` in an existing `CLAUDE.md` where needed. Keep local commands, branch effects, scoped rules, and approvals in the project.

A throwaway Git checkout with zero remotes can opt in using `--local-pilot`. Keep pilot checkouts local.

#### Finish setup

After applying, verify the installation lockfile records `workflow_commit` and remove the temporary worktree.

```bash
git -C "$workflows_repo" worktree remove "$workflow_checkout"
```

For revisions that include the [MIT license](LICENSE), both install modes copy it beside each `SKILL.md` and record it in the lockfile. The `v0.1.0` pin predates the license.

To update, repeat setup with the new tag, preview first, then apply and review the diff. To test a release candidate, set `workflow_commit` to its full commit SHA from a trusted local checkout and create the detached worktree at that commit. The installer reads versioned files at the selected revision and stops on managed-file conflicts. Restore the last reviewed copies or move conflicting, unmanaged files before retrying. Starter files belong to the adopter after installation. Review the release notes for changes to starters and merge applicable changes manually. The installer writes locally, and the project owner decides when to commit or push.

### Roll back a project pin

Use the installer from the project's currently pinned release and pass the older commit as `--ref`. For example, the `v0.1.0` installer expects the older lockfile format, so use the `v0.2.0` installer to roll back from `v0.2.0` to `v0.1.0`.

Run the setup block above with `workflow_tag` set to the currently installed release. Check that `workflow_commit` matches the commit in `.agents/engineering-workflows.lock.json` in the target project. In the same shell, go to the target Git repository, fetch the earlier tag, and preview the rollback once the fetch succeeds.

```bash
rollback_tag="v0.1.0"
target_repo="$(git rev-parse --show-toplevel)" &&
  git -C "$workflows_repo" fetch origin tag "$rollback_tag" &&
  rollback_commit="$(git -C "$workflows_repo" rev-parse --verify "refs/tags/${rollback_tag}^{commit}")" &&
  node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$rollback_commit"
```

Review the preview and resolve any managed-file conflicts before applying. A rollback to `v0.1.0` removes the managed license copies because that release predates the license.

```bash
node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$rollback_commit" --apply
```

Verify that the project lockfile records `rollback_commit`. Review the changes to the lockfile and both skill directories through the project's usual review process, then remove the temporary worktree with the cleanup command above.

## Deliver a change

1. Provide the task brief, examples of current behavior, relevant code and tests, project rules, and acceptance checks. Use approved MCP sources when the agent needs more scope or ticket context.
2. Review the plan when the work involves a new feature or material design or rollout. Explicitly approve any applicable dependency, migration, authentication, or payment decision. A single response can approve the plan and the decisions it names.
3. Let the agent implement within scope and run the applicable checks. Review the diff against the ticket and inspect the evidence, including main and failure flows for UI changes.
4. Record outstanding risks and merge after maintainer review and successful CI on the current PR head, using the project's own Git and deployment rules.

## Maintain and release

When a project exposes a general workflow problem, capture a sanitized example, add a scenario that reproduces it, and propose the fix here. Keep individual project rules in their own repositories. Review the patch and run `node --test`. For changes to workflow behavior or discovery, rerun the affected [live checks](evals/README.md).

Before tagging a release, verify central CI and the disposable pilot on the candidate commit. The pilot requires one complete Codex feature and a live smoke check for each of Codex, Claude Code, and Antigravity. Record the commit, client versions, results, changes, and any adopter steps in the release notes. Tag the reviewed commit only once the gates pass. Pin updates go through each adopter's normal review.
