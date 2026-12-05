# Engineering Workflows

A versioned standard for feature delivery with Codex, Claude Code, and Google Antigravity. Use the [task brief](templates/task-brief.md) to start a conversation, the [shared skill](skills/feature-delivery/SKILL.md) to guide delivery, and the [PR template](templates/pull_request_template.md) to record evidence and decisions.

Created by Dimitrios Kanellopoulos.

## Install and update

Use Node.js 22 and Git. A personal install adds `engineering-feature-delivery` to your client profile so you can use it in public repositories and projects without a pin.

### Copy-paste setup prompt

Paste this into Codex, Claude Code, or Antigravity.

> Install Engineering Workflows for my current client from `https://github.com/jimmykane/engineering-workflows`. Use the release tag I specify, or find the tag at `https://github.com/jimmykane/engineering-workflows/releases/latest`. Check out that exact tag in a separate directory. Run its `scripts/sync.mjs` with Node.js 22 in `personal` mode, passing the release commit as `--ref`. Preview first, apply if there are no conflicts, and verify the lockfile pin.

### Run the installer yourself

Copy the tag from the [latest published release](https://github.com/jimmykane/engineering-workflows/releases/latest) or choose an earlier release. Set `workflow_tag` to that tag and run this from the folder where you keep source checkouts. Replace `codex` with `claude` or `antigravity` if needed.

```bash
workflow_tag="<release-tag>"
git clone --no-checkout https://github.com/jimmykane/engineering-workflows.git &&
  git -C engineering-workflows checkout --detach "refs/tags/$workflow_tag" &&
  node engineering-workflows/scripts/sync.mjs personal --client codex --ref "$workflow_tag"
```

Review the preview, then rerun the `node` command with `--apply` and open a fresh client session. In a project with a pin, use its `feature-delivery` skill. [Codex discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) · [Claude Code discovery](https://code.claude.com/docs/en/skills) · [Antigravity discovery](https://antigravity.google/docs/skills)

<details>
<summary>Private project installs, updates, and rollback</summary>

### Use an existing source checkout

Set `workflows_repo` to the full path of a trusted Engineering Workflows checkout and `workflow_tag` to the release you chose. These commands open the selected release in a temporary worktree for project installs and updates.

```bash
workflows_repo="/path/to/engineering-workflows"
workflow_tag="<release-tag>"
git -C "$workflows_repo" fetch origin tag "$workflow_tag" &&
  workflow_commit="$(git -C "$workflows_repo" rev-parse --verify "refs/tags/${workflow_tag}^{commit}")" &&
  workflow_checkout="$(mktemp -d)" &&
  git -C "$workflows_repo" worktree add --detach "$workflow_checkout" "$workflow_commit"
```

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

To update, open a worktree for the new tag, preview first, then apply and review the diff. For a personal update, run `node "$workflow_checkout/scripts/sync.mjs" personal --client codex --ref "$workflow_commit"`, replacing `codex` with your client as needed. To test a release candidate, set `workflow_commit` to its full commit SHA from a trusted local checkout and create the detached worktree at that commit.

The installer stops on managed-file conflicts. Restore the last reviewed copies or move conflicting unmanaged files before retrying. Review the release notes for changes to project-owned starter files and merge applicable changes manually.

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

</details>

## Deliver a change

1. Provide the task brief, examples of current behavior, relevant code and tests, project rules, and acceptance checks. Use approved MCP sources when the agent needs more scope or ticket context.
2. Review the plan when the work involves a new feature or material design or rollout. Explicitly approve any applicable dependency, migration, authentication, or payment decision. A single response can approve the plan and the decisions it names.
3. Let the agent implement within scope and run the applicable checks. Review the diff against the ticket and inspect the evidence, including main and failure flows for UI changes.
4. Record outstanding risks and merge after maintainer review and successful CI on the current PR head, using the project's own Git and deployment rules.

## Maintain and release

When a project exposes a general workflow problem, capture a sanitized example, add a scenario that reproduces it, and propose the fix here. Keep individual project rules in their own repositories. Review the patch and run `node --test`. For changes to workflow behavior or discovery, rerun the affected [live checks](evals/README.md).

**Release preflight** runs on each push to `main`. It tests the pushed commit and exercises clean personal and project installs, project upgrade, and rollback from the previous stable tag in disposable directories. The run summary contains the draft release notes.

A push that introduces a product commit titled `fix:` or `feat:` runs the live pilot after preflight. Scoped titles such as `fix(installer):` also work. A fix bumps the patch version. Any unreleased feature bumps the minor version. Documentation, tests, and release automation changes alone run preflight only. When Standard checks, preflight, and the live pilot pass on the same commit, Actions tags it and publishes a GitHub Release with the changes and sanitized verification evidence.

The live pilot exercises the complete synthetic timer feature in Codex and checks project and personal skill discovery in Codex, Claude Code, and Antigravity. Set `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, and `GEMINI_API_KEY` as repository Actions secrets with access to the respective provider APIs. Client or check failures stop publishing. Pin updates go through each adopter's normal review.

To run a rehearsal, open **Actions → Release preflight → Run workflow** and enter the planned and previous release tags. Enter a full candidate commit SHA to test a specific revision, or leave it blank to use the selected ref. Enable **Run the live Codex, Claude Code, and Antigravity pilot** to include the live checks. Manual runs are preflight and pilot rehearsals only.
