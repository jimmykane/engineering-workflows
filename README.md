# Engineering Workflows

**Give your coding agent a workflow from task brief to pull request.**

Start with a clear brief, review the plan when the change needs approval, and get a PR that shows what changed, which checks ran, and how to verify the result. For UI changes, include matching before-and-after screenshots or a short recording. Use the same workflow with Codex, Claude Code, Google Antigravity, and Hermes Agent.

[Quick start](#quick-start) · [See the example PR](https://github.com/jimmykane/engineering-workflows/pull/4#evidence) · [Latest release](https://github.com/jimmykane/engineering-workflows/releases/latest)

## What reviewers see

These screenshots from [PR #4](https://github.com/jimmykane/engineering-workflows/pull/4#evidence) show the same synthetic timer form after submitting `0` minutes, captured in Chrome at the same viewport size.

| Before | After |
| --- | --- |
| ![The timer accepts zero minutes](https://github.com/user-attachments/assets/1113f532-5e44-4c51-8e69-7c780109906b) | ![The timer keeps zero in the field and explains the allowed range](https://github.com/user-attachments/assets/b635c56f-4738-4d02-a26b-9a15fa289469) |

<a name="install-and-update"></a>

## Quick start

You’ll need Node.js 22 and Git. Paste this into Codex, Claude Code, Google Antigravity, or Hermes Agent to install or update the skill in your personal profile. Use a personal install for public repositories. For Hermes, choose a release that lists Hermes support and run the installer on the machine that runs the target profile.

> Install Engineering Workflows for my current client from `https://github.com/jimmykane/engineering-workflows`. Use the release tag I give you or find the latest at `https://github.com/jimmykane/engineering-workflows/releases/latest`. Check out that tag in a separate directory and run its `scripts/sync.mjs` with Node.js 22 in `personal` mode, passing the release commit as `--ref`. For Hermes, confirm the destination profile and use `--hermes-home` if it differs from the active profile. Preview first, apply if the preview shows no conflicts, and verify the lockfile pin.

Open a fresh session and ask your agent to use `engineering-feature-delivery` with the [task brief](templates/task-brief.md). If your project has a pin, use its `feature-delivery` skill.

<details>
<summary>Run the installer yourself</summary>

Copy the tag from the [latest published release](https://github.com/jimmykane/engineering-workflows/releases/latest) or choose an earlier release. Set `workflow_tag` to that tag and run this from the folder where you keep source checkouts. Replace `codex` with `claude`, `antigravity`, or `hermes` as needed.

```bash
workflow_tag="<release-tag>"
git clone --no-checkout https://github.com/jimmykane/engineering-workflows.git &&
  git -C engineering-workflows checkout --detach "refs/tags/$workflow_tag" &&
  node engineering-workflows/scripts/sync.mjs personal --client codex --ref "$workflow_tag"
```

Review the preview, then rerun the `node` command with `--apply` and open a fresh client session. [Codex discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) · [Claude Code discovery](https://code.claude.com/docs/en/skills) · [Antigravity discovery](https://antigravity.google/docs/skills)

### Hermes profiles

The installer uses the absolute path in `HERMES_HOME` when set and otherwise uses the default Hermes home. To target a named profile from an ordinary shell, get its path with `hermes profile show <profile>` and pass that absolute path. For example, preview an install into a profile named `work` on macOS or Linux.

```bash
node engineering-workflows/scripts/sync.mjs personal --client hermes --ref "$workflow_tag" \
  --hermes-home "$HOME/.hermes/profiles/work"
```

If the profile already has an unmanaged copy, add `--adopt-from <old-tag>` to the preview to verify it against the earlier release. Apply only after confirming the path and pin. If the files differ, move the entire existing directory outside Hermes’s skills folder for safekeeping, then preview a fresh install. After applying, open a fresh session in the same profile and look for `engineering-feature-delivery` in `/skills list`. [Hermes profiles](https://hermesagent.com/docs/user-guide/profiles) · [Hermes skill discovery](https://hermesagent.com/docs/user-guide/features/skills)

</details>

## Deliver a change

1. Fill in the [task brief](templates/task-brief.md) with current behavior, relevant code and tests, project rules, and acceptance checks. Use approved MCP sources when the agent needs more scope or ticket context.
2. Use the [shared skill](skills/feature-delivery/SKILL.md) to guide the work. Review the plan when it involves a new feature or material design or rollout. Explicitly approve any applicable dependency, migration, authentication, or payment decision. A single response can approve the plan and the decisions it names.
3. Let the agent implement within scope and run the applicable checks. Use the [PR template](templates/pull_request_template.md). For features, include the approved approach, acceptance checks and deviations in the PR body. Record the checks, evidence and remaining risks separately. Review the diff against the ticket and inspect the evidence, including main and failure flows for UI changes. See [visual evidence](evals/README.md#visual-evidence) for capture and attachment instructions.
4. Merge after maintainer review and successful CI on the current PR head, using the project's own Git and deployment rules.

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

## Feature PRs and evaluation

For feature PRs, use a `feat:` title or the `feature` label. **Feature PR plan** checks the description on creation and updates. It also recognizes `feature:`, scoped feature titles, `feature/` branches, the `enhancement` label and an explicit Implementation plan section. Routine fixes can remove the whole section. The check looks for filled-in fields. The reviewer judges whether the content matches the approved plan. Editing the PR description reruns the check without a new commit.

Standard checks verify that changed shared guidance reaches a scored evaluation case. To measure behavior, the owner can [run one Codex comparison on GitHub](evals/README.md#manual-github-comparison). Paid evaluations are optional.

## Maintain and release

When a project exposes a general workflow problem, capture a sanitized example, add a scenario that reproduces it, and propose the fix here. Keep individual project rules in their own repositories. Review the patch and run `node --test`. For changes to workflow behavior or discovery, rerun the affected [live checks](evals/README.md).

Use the [skill comparison and hill-climbing commands](evals/README.md#compare-and-improve-the-skill) to compare skill revisions against the same cases and test narrowly scoped skill improvements before proposing a release. See the [recorded three-client example](evals/example-run.md).

**Release preflight** runs on each push to `main`. It tests the pushed commit and exercises clean personal and project installs, project upgrade, and rollback from the previous stable tag in disposable directories. The run summary contains the draft release notes.

To draft notes for a chosen version, open **Actions → Release preflight → Run workflow** and enter the planned and previous release tags. Enter the full candidate commit SHA to test a specific revision, or leave it blank to use the selected ref.

Prepare a release with GitHub CLI access and the [signed-in clients for the local pilot](evals/README.md#run-the-local-release-pilot). Run from the source checkout and replace the example version with the one you plan to publish.

```bash
node scripts/prepare-release.mjs --release-tag v0.3.0 > release-notes.md
```

The command verifies GitHub checks on the selected commit, repeats install, upgrade, and rollback checks, and adds sanitized live pilot results to the notes. It tests `HEAD` by default. Pass `--candidate` with a commit SHA to test a specific revision already in the checkout. The pilot temporarily stages the candidate’s personal skill if your installed copy differs, then restores your copy.

For changes to Hermes installation or discovery, also run the [Hermes profile pilot](evals/README.md#hermes-profile-pilot) and record its results in the notes.

Review the notes, tag the commit reported by the command, push the tag, and publish the GitHub Release. Pin updates go through each adopter's normal review.

Created by Dimitrios Kanellopoulos. Released under the [MIT license](LICENSE).
