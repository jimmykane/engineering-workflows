# Maintenance and releases

## Feature PR plan check

For feature PRs, use a `feat:` title or the `feature` label and fill out the [PR template](../templates/pull_request_template.md). **Feature PR plan** checks the description on creation and updates. It also recognizes `feature:`, scoped feature titles, `feature/` branches, the `enhancement` label and an explicit Implementation plan section. Routine fixes can remove the whole section.

The check looks for filled-in approach, acceptance checks and deviations. The reviewer judges whether the content matches the approved plan. Editing the PR description reruns the check without a new commit.

The template also prompts for ticket disposition, incoming signature verification when required, and independent acceptance when the project adopts it. Record these in the existing ticket and verification sections. They do not add mandatory fields to the feature PR plan check.

## Independent product acceptance (optional)

The shared skill and feature PR plan already call for observable acceptance checks. For a meaningful behavior change, state the expected main and failure outcomes in the approved plan. A project may choose an independent tester to exercise those outcomes after successful CI. Use the same reviewed revision, trusted test environment and synthetic evidence. For UI work, exercise the user journey; for library or backend work, exercise the relevant consumer contract or integration. Report accepted, acceptance failed, or manual verification needed, with the tested revision, criteria, evidence and remaining gaps. Static review and passing CI alone do not demonstrate a user journey unless the existing tests actually cover the specified outcomes. Keep acceptance advisory unless the project explicitly adopts a merge gate. Routine formatting and documentation changes do not need a separate acceptance run.

## Workflow evaluation

Standard checks verify that changed shared guidance reaches a scored evaluation case. To measure behavior, the owner can [run one Codex comparison on GitHub](../evals/README.md#manual-github-comparison). Paid evaluations are optional.

For material changes to shared workflow decisions, add or revise a scored synthetic regression, run a focused live comparison, and record a bounded hill-climb with a reserved case or a specific reason it could not run. Adopt an optimizer edit only if the held-out gates pass and the maintainer-reviewed diff stays in scope. Wording and link corrections without changed behavior need only the applicable offline checks.

Use the [skill comparison and hill-climbing commands](../evals/README.md#compare-and-improve-the-skill) to compare skill revisions against the same cases and test narrowly scoped skill improvements before proposing a release. [Preview the evaluation](../evals/README.md#preview-an-evaluation) to check revisions, selected cases and session budgets before running it. Use the project control to measure the workflow's contribution, the token objective to test shorter instructions, and the cost objective to reduce reported cost per successful task while preserving measured behavior. See the [recorded evaluations](../evals/example-run.md).

## Release process

When a project exposes a general workflow problem, capture a sanitized example, add a scenario that reproduces it and propose the fix here. Keep individual project rules in their own repositories. Review the patch and run `node --test`. For changes to workflow behavior or discovery, rerun the affected [live checks](../evals/README.md).

### Preflight

**Release preflight** runs on each push to `main`. It tests the pushed commit and exercises clean installs, upgrades and rollbacks for personal and project installations from the previous stable tag in disposable directories. Personal upgrade and rollback checks use releases with the current personal skill layout, introduced in v0.2.0. The run summary contains the draft release notes.

To draft notes for a chosen version, open **Actions → Release preflight → Run workflow** and enter the planned and previous release tags. Enter the full candidate commit SHA to test a specific revision, or leave it blank to use the selected ref.

### Prepare and publish

Prepare a release with GitHub CLI access and the [signed-in clients for the local pilot](../evals/README.md#run-the-local-release-pilot). Run from the source checkout and replace `<new-release-tag>` with the planned version.

```bash
release_tag="<new-release-tag>"
node scripts/prepare-release.mjs --release-tag "$release_tag" > release-notes.md
```

The command verifies GitHub checks on the selected commit, repeats install, upgrade and rollback checks, and adds sanitized live pilot results to the notes. It tests `HEAD` by default. Pass `--candidate` with a commit SHA to test a specific revision already in the checkout. The pilot temporarily stages the candidate's personal skill if your installed copy differs, then restores your copy.

Review the notes, tag the commit reported by the command, push the tag and publish the GitHub Release. Pin updates go through each adopter's normal review.

## Repository artwork

The [social preview image](assets/social-preview.png) is sized for GitHub at 1280 × 640 pixels. The [README banner](assets/readme-banner.png) uses a shallower crop of the same artwork. To update the repository's link preview, upload the social preview image under **Settings → Social preview**. See [GitHub's social preview instructions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview).
