#!/usr/bin/env bash
# Merge a new upstream new-api release into a sync branch.
# Usage: scripts/pr-sync-upstream.sh v1.0.0-rc.53
set -euo pipefail

tag="${1:?usage: scripts/pr-sync-upstream.sh <upstream-tag>  (list tags: git tag --sort=-v:refname | head)}"

git fetch upstream --tags
git rev-parse -q --verify "refs/tags/$tag" >/dev/null || { echo "Unknown tag: $tag"; exit 1; }
git diff --quiet && git diff --cached --quiet || { echo "Commit or stash your changes first."; exit 1; }

git switch main
git switch -c "sync/$tag"

if ! git merge --no-ff "$tag" -m "Merge upstream new-api $tag"; then
  # Generated file: take upstream's copy, the frontend build regenerates it with our routes.
  if git diff --name-only --diff-filter=U | grep -qx 'web/src/routeTree.gen.ts'; then
    git checkout --theirs web/src/routeTree.gen.ts && git add web/src/routeTree.gen.ts
  fi
  echo
  echo "Conflicts left to resolve (keep upstream's change, re-add our // CUSTOM lines):"
  git diff --name-only --diff-filter=U
  echo
  echo "Then: git add <files> && git commit, and run the build/test steps below."
  exit 1
fi

cat <<MSG

Merged $tag into sync/$tag. Next:
  (cd web && bun install && bun run build)   # also regenerates routeTree.gen.ts
  go build ./... && go run .                 # smoke test
  git add -A && git commit -m "Regenerate routes" || true
  git switch main && git merge sync/$tag && git push
MSG
