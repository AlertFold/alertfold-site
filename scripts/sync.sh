#!/bin/bash
# Brings the documentation of a release of Alertfold, and leaves it staged if something
# changed: scripts/sync.sh FOLDER, with that release checked out and all its history.
# Each page says which commit it comes from. If only that is new, there is nothing to do.
set -euo pipefail
cd "$(dirname "$0")/.."
export ALERTFOLD=$1
pages=(src/content/docs/docs public/docs public/llms.txt)

# Somebody may have brought it from a later commit already.
now=$(sed -n 's/^<!-- From Alertfold \([0-9a-f]*\),.*/\1/p' src/content/docs/docs/grouping.md)
if [ -n "$now" ] && git -C "$ALERTFOLD" merge-base --is-ancestor HEAD "$now"; then
  echo "The website has the documentation of this release, or a later one"
  exit
fi

node scripts/docs.mjs HEAD
for page in "${pages[@]}"; do
  if [ -e "$page" ] || [ -n "$(git ls-files "$page")" ]; then git add -A "$page"; fi
done
if [ -z "$(git diff --cached -I '^<!-- From Alertfold ' --stat)" ]; then
  git reset -q --hard
  echo "The documentation did not change"
fi
