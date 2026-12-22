# Installation and updates

Engineering Workflows uses the same canonical skill across Codex, Claude Code and Google Antigravity. Install from a trusted release and keep its commit pin so that updates can be reviewed and reproduced.

## Choose an installation mode

| Mode | Where the skill is installed | When to use it |
| --- | --- | --- |
| Personal | Your client profile | Public repositories or a shared workflow across your projects |
| Project | The target project's skill directories | Private GitHub repositories with a team-reviewed version pin |

Both modes require Node.js 22 and Git. Project mode also requires an authenticated GitHub CLI to verify that every configured fetch and push remote is private.

For GitHub visual evidence uploads, use an authenticated GitHub CLI version 2.99.0 or later with repository push access. Confirm that `gh pr edit --help` lists `--attach`. See [GitHub's CLI attachment documentation](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli). This capability is needed when publishing media, so local implementation and verification can proceed while an older CLI upgrade is pending.

The [agent-assisted quick start](../README.md#quick-start) works for personal installations. Use the commands below to install or update manually.

## Select a release

Choose the [latest published release](https://github.com/jimmykane/engineering-workflows/releases/latest) or an earlier release. If you do not already have a trusted source checkout, clone it once from the directory where you keep your projects.

```bash
git clone --no-checkout https://github.com/jimmykane/engineering-workflows.git
```

Set `workflows_repo` to the absolute path of that checkout and `workflow_tag` to the release you chose. Use the same preparation for installation and updates, including when you already have a source checkout. A temporary worktree keeps the selected release separate from your regular checkout.

```bash
workflows_repo="/path/to/engineering-workflows"
workflow_tag="<release-tag>"
git -C "$workflows_repo" fetch origin tag "$workflow_tag" &&
  workflow_commit="$(git -C "$workflows_repo" rev-parse --verify "refs/tags/${workflow_tag}^{commit}")" &&
  workflow_checkout="$(mktemp -d)" &&
  git -C "$workflows_repo" worktree add --detach "$workflow_checkout" "$workflow_commit"
```

Keep the same shell open for the installation and cleanup commands.

## Personal install

Choose the client you use.

| Client | `--client` value | Personal skill directory |
| --- | --- | --- |
| Codex | `codex` | `~/.agents/skills/engineering-feature-delivery/` |
| Claude Code | `claude` | `~/.claude/skills/engineering-feature-delivery/` |
| Google Antigravity | `antigravity` | `~/.gemini/config/skills/engineering-feature-delivery/` |

Preview the install or update using the selected release. Replace `codex` with the appropriate client value.

```bash
workflow_client="codex"
node "$workflow_checkout/scripts/sync.mjs" personal --client "$workflow_client" --ref "$workflow_commit"
```

If the preview shows no conflicts, run the same command with `--apply`.

```bash
node "$workflow_checkout/scripts/sync.mjs" personal --client "$workflow_client" --ref "$workflow_commit" --apply
```

Verify that `engineering-workflows.lock.json` in the personal skill directory records `workflow_commit`. Open a fresh client session and ask it to use `engineering-feature-delivery` with the [task brief](../templates/task-brief.md).

[Codex discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) · [Claude Code discovery](https://code.claude.com/docs/en/skills) · [Antigravity discovery](https://antigravity.google/docs/skills)

## Project install

Project mode requires a private GitHub `origin` and verifies that all configured fetch and push targets are private GitHub repositories. Use a personal install for public projects.

After selecting the release, go to the target Git repository in the same shell and preview the install or update.

```bash
target_repo="$(git rev-parse --show-toplevel)" &&
  node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$workflow_commit"
```

When the preview is accepted, apply the installation.

```bash
node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$workflow_commit" --apply
```

Project mode writes skill copies for all three clients in `.agents/skills/feature-delivery/` and `.claude/skills/feature-delivery/`. Commit both directories and the `.agents/engineering-workflows.lock.json` pin through the project's review process. Confirm the lockfile records `workflow_commit`.

On the first install, the tool adds starter instructions and a PR template where missing. If the project already has those files, review the suggested additions and merge them manually, including `@AGENTS.md` in an existing `CLAUDE.md` where needed. Keep local commands, branch effects, scoped rules and approvals in the project.

Open a fresh client session and use the project's `feature-delivery` skill.

### Local pilot

For a disposable Git repository with zero remotes, use `--local-pilot` on both the preview and apply commands. Keep pilot checkouts local. See the [evaluation guide](../evals/README.md) for synthetic fixtures and the expected observations.

## Updates and conflicts

To update either mode, reuse your source checkout, select the new release, preview and apply using the relevant install commands above. Review release notes for changes to project-owned starter files and merge applicable changes manually.

The installer stops on managed-file conflicts. Restore the last reviewed copies or move conflicting unmanaged files before retrying. Review project diffs through the usual review process.

To test a release candidate, set `workflow_commit` to its full commit SHA from a trusted local checkout and create a detached worktree at that commit instead of fetching a tag.

For revisions that include the [MIT license](../LICENSE), both install modes copy it beside each `SKILL.md` and record it in the lockfile. The `v0.1.0` pin predates the license.

## Select a rollback revision

Use the installer from the currently pinned release and pass the older release commit as `--ref`. Run the [release setup](#select-a-release) above with `workflow_tag` set to the currently installed release. Check that `workflow_commit` matches the existing lockfile pin. In the same shell, select the earlier release you need.

```bash
rollback_tag="<earlier-release-tag>"
git -C "$workflows_repo" fetch origin tag "$rollback_tag" &&
  rollback_commit="$(git -C "$workflows_repo" rev-parse --verify "refs/tags/${rollback_tag}^{commit}")"
```

## Roll back a personal install

When both releases are v0.2.0 or newer, preview the selected rollback using the [client value](#personal-install) for your profile. Replace `codex` as needed.

```bash
workflow_client="codex"
node "$workflow_checkout/scripts/sync.mjs" personal --client "$workflow_client" --ref "$rollback_commit"
```

Review the preview and resolve any managed-file conflicts before applying.

```bash
node "$workflow_checkout/scripts/sync.mjs" personal --client "$workflow_client" --ref "$rollback_commit" --apply
```

Verify that the personal lockfile records `rollback_commit` and open a fresh client session.

## Roll back a project pin

Go to the target Git repository in the same shell and preview the selected rollback. For example, the `v0.1.0` installer expects the older lockfile format, so use the `v0.2.0` installer to roll back from `v0.2.0` to `v0.1.0`.

```bash
target_repo="$(git rev-parse --show-toplevel)" &&
  node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$rollback_commit"
```

Review the preview and resolve any managed-file conflicts before applying. A rollback to `v0.1.0` removes the managed license copies because that release predates the license.

```bash
node "$workflow_checkout/scripts/sync.mjs" project --target "$target_repo" --ref "$rollback_commit" --apply
```

Verify the project lockfile records `rollback_commit`. Review changes to the lockfile and both skill directories through the project's usual review process.

## Clean up

Once you have verified the selected pin, remove the temporary worktree.

```bash
git -C "$workflows_repo" worktree remove "$workflow_checkout"
```
