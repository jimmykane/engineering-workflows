#!/usr/bin/env bash
set -euo pipefail

git fetch --quiet --tags origin +refs/heads/main:refs/remotes/origin/main
git merge-base --is-ancestor "$RELEASE_SHA" refs/remotes/origin/main
plan="$(node scripts/release-plan.mjs "$RELEASE_BEFORE" "$RELEASE_SHA")"
grep -Fxq -- "release_tag=$RELEASE_TAG" <<< "$plan"
grep -Fxq -- "previous_tag=$RELEASE_PREVIOUS_TAG" <<< "$plan"

# Standard checks run separately on the same push. Wait for their result on this exact commit.
for attempt in {1..18}; do
  check="$(gh run list --workflow checks.yml --commit "$RELEASE_SHA" --branch main --event push --limit 1 \
    --json status,conclusion --jq '.[0] | [.status, .conclusion] | @tsv')"
  if [[ "$check" == completed$'\t'* ]]; then break; fi
  sleep 5
done
if [[ "$check" != $'completed\tsuccess' ]]; then
  printf '%s\n' 'Standard checks must pass on the release commit.' >&2
  exit 1
fi

notes="$RUNNER_TEMP/publish-notes.md"
printf '%s' "$RELEASE_NOTES" | base64 --decode | sed '/^## Maintainer review$/,$d' > "$notes"
grep -Fxq -- "- Candidate commit \`$RELEASE_SHA\`." "$notes"
printf '%s\n\n' '- Standard checks passed on the candidate commit.' >> "$notes"
pilot="$RUNNER_TEMP/verified-pilot.md"
printf '%s' "$RELEASE_PILOT_NOTES" | base64 --decode > "$pilot"
grep -Fxq -- "- Candidate commit \`$RELEASE_SHA\`." "$pilot"
cat "$pilot" >> "$notes"
marker="<!-- engineering-workflows automatic release $RELEASE_SHA -->"
printf '\n%s\n' "$marker" >> "$notes"

tag_ref="refs/tags/$RELEASE_TAG"
if git show-ref --verify --quiet "$tag_ref"; then
  # A retry can reuse a tag created by an earlier attempt for the same verified commit.
  test "$(git rev-parse "$tag_ref^{commit}")" = "$RELEASE_SHA"
  git cat-file -p "$tag_ref" | grep -Fx -- "$marker" > /dev/null
  published="$(gh release list --limit 100 --json tagName,isDraft --jq '.[] | select(.isDraft == false) | .tagName')"
  if grep -Fxq -- "$RELEASE_TAG" <<< "$published"; then
    printf 'Release %s is already published.\n' "$RELEASE_TAG"
    exit 0
  fi
else
  git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    -c tag.gpgSign=false tag --annotate --cleanup=verbatim --file "$notes" "$RELEASE_TAG" "$RELEASE_SHA"
  git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push --no-follow-tags origin "$tag_ref:$tag_ref"
fi

test "$(git ls-remote origin "$tag_ref^{}" | cut -f1)" = "$RELEASE_SHA"
gh release create "$RELEASE_TAG" --verify-tag --title "Engineering Workflows $RELEASE_TAG" --notes-file "$notes"
verified="$(gh release view "$RELEASE_TAG" --json isDraft,tagName --jq '[.tagName, .isDraft] | @tsv')"
test "$verified" = "$RELEASE_TAG"$'\tfalse'
