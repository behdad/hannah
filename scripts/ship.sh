#!/bin/sh
# Test, commit, push and deploy exactly what's staged.
#
#   git add <files>; scripts/ship.sh "Commit message"
#
# The staged changes go to a scratch worktree (from HEAD); there: npm test,
# npm run bust, the playtest; only with "All good" and no "problem": commit
# (with the hashes bust made from exactly those files), push, deploy.  So
# what's unstaged (work going on meanwhile) stays out, untested, and the
# folder can be edited while this runs.  The local branch then points at
# the new commit; the unstaged changes are kept.
#
# Deploy: the command in `git config hannah.deploy`, if any (local to this
# checkout, not in the repo); run after the push.
set -eu
msg=${1:?usage: scripts/ship.sh "commit message"}
root=$(git rev-parse --show-toplevel)
cd "$root"
git diff --cached --quiet && { echo 'Nothing staged.' >&2; exit 2; }
branch=$(git symbolic-ref --short HEAD)

# What's staged, kept now (another ship finishing meanwhile resets the
# index); and the folder as it is now (HEAD plus what's staged), to tell
# after which files were edited meanwhile.
patch=$(mktemp "${TMPDIR:-/tmp}/hannah-ship.XXXXXX.patch")
git diff --cached --binary > "$patch"
start=$(git write-tree)
# Every song played through only when what's staged changes how songs
# are read, played or drawn; else a few that cover the hard cases
# (scripts/playtest.mjs).
if git diff --cached --name-only | grep -qE '^js/(songs|music|player|sheet|falling|keyboard|chords|hands)\.js$'; then all=1; else all=; fi

# One at a time: a second waits for the first (each moves the branch).
lock="$(git rev-parse --path-format=absolute --git-common-dir)/ship.lock" # (absolute: a ship that fails in its scratch folder still frees it)
until mkdir "$lock" 2>/dev/null; do echo 'Waiting for another ship…'; sleep 10; done

wt=$(mktemp -d "${TMPDIR:-/tmp}/hannah-ship.XXXXXX")
log="$wt.playtest.log"
cleanup() { git worktree remove --force "$wt" 2>/dev/null || true; rmdir "$lock" 2>/dev/null || true; rm -f "$patch"; }
trap cleanup EXIT
git worktree add -q --detach "$wt" HEAD
git -C "$wt" apply --index --3way "$patch" || {  # (--3way: on top of what a ship before it already made)
  echo "ship.sh: nothing shipped: what's staged doesn't fit on top of $(git rev-parse --short HEAD), which a ship before it changed near the same lines.  Your files are as they were: git add them again, and ship again." >&2
  exit 1
}

cd "$wt"
npm test
npm run bust >/dev/null
echo "Playtest… (log: $log)"
ALL_SONGS=$all timeout 900 node scripts/playtest.mjs > "$log" 2>&1 || true
grep -n '✗\|problem' "$log" || true
tail -1 "$log"
if ! grep -q '^All good' "$log" || grep -q problem "$log"; then
  echo 'Not shipped.' >&2; exit 1
fi
rm -f "$log"   # (kept only when it says what went wrong)

git add -A
git commit -q -m "$msg"
git fetch -q origin "$branch"
if ! git merge-base --is-ancestor "origin/$branch" HEAD; then
  # Newer commits there: on top of them, the hashes made again.
  git rebase -q "origin/$branch"
  npm run bust >/dev/null
  git add -A
  git diff --cached --quiet || git commit -q --amend --no-edit
fi
git push -q origin "HEAD:$branch"
new=$(git rev-parse HEAD)

# Back in the folder: the branch at the new commit.  A file as it was at
# the start (nothing done to it meanwhile, nor unstaged before): exactly as
# committed, hashes and all.  Any other: kept as it is, work going on.
cd "$root"
git reset -q "$new"
kept=
for f in $(git diff --name-only); do
  if [ "$(git hash-object -- "$f" 2>/dev/null)" = "$(git rev-parse -q --verify "$start:$f" 2>/dev/null)" ]; then
    git checkout -q -- "$f"
  else kept=1; fi
done
[ -z "$kept" ] || npm run bust >/dev/null
# A page whose hashes were all that was behind: the bust makes it as
# committed but for a new build time; as committed, then (not left
# differing in only that).
for f in $(git diff --name-only); do
  if [ -z "$(git diff -U0 -- "$f" | grep '^[-+]' | grep -v '^\(---\|+++\) ' | grep -v 'name="hannah-built"')" ]; then
    git checkout -q -- "$f"
  fi
done
git log --oneline -1 | cut -c1-80

deploy=$(git config --get hannah.deploy || true)
if [ -n "$deploy" ]; then sh -c "$deploy"; else echo '(No hannah.deploy set: not deployed.)'; fi
