#!/usr/bin/env bash
# PR upkeep in one call: rebase onto the base, regenerate bun.lock and generated files, format, push, rerun CI.
# Usage: scripts/pr-ops.sh --help
set -Eeuo pipefail

# stdout carries only the result block; everything else goes to stderr.
exec 3>&1 1>&2

usage() {
  cat <<'EOF'
Usage: scripts/pr-ops.sh --repo <owner/name> --branch <head-branch> [--base main]
                         [--open --title "..." --body-file <path>] [--dry-run]

Works on a temporary clone of the target repo; the caller's working tree is never touched.
Commands come from the target repo's package.json:
  scripts."pr-ops:format"    required: formatter/lint with safe autofix
  scripts."pr-ops:generate"  optional: regenerates the files listed in prOps.generated
  prOps.generated            optional: files a rebase conflict may be resolved by regenerating

Result on stdout:
  status: ok | conflict | refused | error
  branch: <name>  head: <sha>
  pr: <url or none>
  ci: rerun | triggered | none
  files:            (only for conflict or refused, one path per line)
  reason: <one line>
Exit codes: 0 ok, 2 conflict or refused, 1 error.
EOF
}

REPO=""
BRANCH=""
BASE="main"
OPEN=0
TITLE=""
BODY_FILE=""
DRY_RUN=0

STATUS=""
HEAD_SHA="none"
PR_URL="none"
CI="none"
FILES=""
REASON=""
TMP=""
WORK=""

cleanup() {
  [ -n "$TMP" ] && rm -rf "$TMP"
  return 0
}
trap cleanup EXIT

finish() {
  trap - ERR
  local code=1
  case "$STATUS" in
    ok) code=0 ;;
    conflict | refused) code=2 ;;
  esac
  {
    echo "status: $STATUS"
    echo "branch: ${BRANCH:-none}  head: $HEAD_SHA"
    echo "pr: $PR_URL"
    echo "ci: $CI"
    if [ -n "$FILES" ]; then
      echo "files:"
      printf '%s\n' "$FILES" | sed 's/^/  /'
    fi
    echo "reason: $REASON"
  } >&3
  exit "$code"
}

fail() {
  STATUS="error"
  REASON="$1"
  finish
}

refuse() {
  STATUS="refused"
  REASON="$1"
  FILES="${2:-}"
  finish
}

on_err() {
  trap - ERR
  fail "unexpected failure at line $1"
}
trap 'on_err $LINENO' ERR

g() { git -C "$WORK" "$@"; }
in_work() { (cd "$WORK" && "$@"); }

while [ $# -gt 0 ]; do
  case "$1" in
    --repo) REPO="${2:-}"; shift 2 ;;
    --branch) BRANCH="${2:-}"; shift 2 ;;
    --base) BASE="${2:-}"; shift 2 ;;
    --open) OPEN=1; shift ;;
    --title) TITLE="${2:-}"; shift 2 ;;
    --body-file) BODY_FILE="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h | --help) usage >&3; exit 0 ;;
    *) usage; fail "unknown argument: $1" ;;
  esac
done

[ -n "$REPO" ] || { usage; fail "--repo is required"; }
[ -n "$BRANCH" ] || { usage; fail "--branch is required"; }
[[ "$REPO" =~ ^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$ ]] || fail "--repo must be <owner/name>"
git check-ref-format --branch "$BRANCH" >/dev/null 2>&1 || fail "invalid branch name: $BRANCH"
git check-ref-format --branch "$BASE" >/dev/null 2>&1 || fail "invalid base name: $BASE"
if [ "$OPEN" = 1 ]; then
  [ -n "$TITLE" ] || fail "--open requires --title"
  [ -f "$BODY_FILE" ] || fail "--open requires --body-file pointing to a file"
fi
for tool in git gh bun; do
  command -v "$tool" >/dev/null 2>&1 || fail "$tool is not installed"
done

# Step 1: refuse to touch the base or default branch.
[ "$BRANCH" != "$BASE" ] || refuse "branch is the base branch ($BASE)"
DEFAULT_BRANCH="$(gh repo view "$REPO" --json defaultBranchRef --jq .defaultBranchRef.name)" ||
  fail "cannot read $REPO (gh repo view failed)"
[ "$BRANCH" != "$DEFAULT_BRANCH" ] || refuse "branch is the default branch of $REPO ($DEFAULT_BRANCH)"

TMP="$(mktemp -d "${TMPDIR:-/tmp}/pr-ops.XXXXXX")"
WORK="$TMP/repo"
GH_HELPER='!gh auth git-credential'
git -c credential.helper= -c "credential.helper=$GH_HELPER" clone --quiet --no-tags \
  "https://github.com/$REPO.git" "$WORK" || fail "clone of $REPO failed"
g config credential.helper ''
g config --add credential.helper "$GH_HELPER"
g config core.hooksPath /dev/null

g rev-parse --verify --quiet "origin/$BASE" >/dev/null || fail "base branch $BASE not found on $REPO"
g rev-parse --verify --quiet "origin/$BRANCH" >/dev/null || fail "branch $BRANCH not found on $REPO"
SHA_BEFORE="$(g rev-parse "origin/$BRANCH")"
HEAD_SHA="$SHA_BEFORE"

g checkout --quiet -B "$BRANCH" "origin/$BRANCH"
[ -z "$(g status --porcelain)" ] || refuse "working tree is not clean"

# Commands and the generated-file list come from the target repo, not from its name.
read_config() {
  g show "$1:package.json" 2>/dev/null | (
    cd "$TMP" && bun -e '
      const pkg = JSON.parse(await Bun.stdin.text())
      const scripts = pkg.scripts ?? {}
      console.log(scripts["pr-ops:format"] ? "1" : "0")
      console.log(scripts["pr-ops:generate"] ? "1" : "0")
      for (const file of pkg.prOps?.generated ?? []) console.log(file)
    '
  ) || true
}

CONFIG=""
for rev in "origin/$BRANCH" "origin/$BASE"; do
  CONFIG="$(read_config "$rev")"
  [ "$(printf '%s\n' "$CONFIG" | sed -n 1p)" = "1" ] && break
  CONFIG=""
done
[ -n "$CONFIG" ] || refuse "$REPO does not declare scripts.\"pr-ops:format\" in package.json"
HAS_GENERATE="$(printf '%s\n' "$CONFIG" | sed -n 2p)"
GENERATED="$(printf '%s\n' "$CONFIG" | sed -n '3,$p')"
if [ -n "$GENERATED" ] && [ "$HAS_GENERATE" != "1" ]; then
  refuse "prOps.generated is not empty but scripts.\"pr-ops:generate\" is missing" "$GENERATED"
fi

RISKY_RE='^\.github/workflows/|^\.github/(settings\.ya?ml|rulesets/|branch-protection)|(^|/)\.env(\.(local|production|development|staging))?$|\.(pem|key|p12|pfx)$|(^|/)id_(rsa|ed25519|ecdsa)|(^|/)secrets?(\.|/)'
risky_paths() { grep -E "$RISKY_RE" || true; }
RISKY_BEFORE="$(g diff --name-only "origin/$BASE...origin/$BRANCH" | risky_paths)"

# Step 2 and 3: rebase; on conflict resolve only the mechanical files.
rebase_in_progress() {
  [ -d "$(g rev-parse --path-format=absolute --git-path rebase-merge)" ] || [ -d "$(g rev-parse --path-format=absolute --git-path rebase-apply)" ]
}

is_generated() { [ -n "$GENERATED" ] && printf '%s\n' "$GENERATED" | grep -Fxq -- "$1"; }

resolve_conflict() {
  local file="$1" name side
  name="$(basename "$file")"
  case "$file" in
    packages/infra/database/drizzle/*) return 1 ;;
  esac
  if [ "$name" = "bun.lock" ] || is_generated "$file"; then
    g checkout --ours -- "$file" 2>/dev/null || return 1
    g add -- "$file"
  elif [ "$name" = "CHANGELOG.md" ]; then
    for side in 1 2 3; do
      g show ":$side:$file" >"$TMP/merge.$side" 2>/dev/null || : >"$TMP/merge.$side"
    done
    git merge-file --union -p "$TMP/merge.2" "$TMP/merge.1" "$TMP/merge.3" >"$WORK/$file"
    g add -- "$file"
  else
    return 1
  fi
}

if ! g rebase --empty=drop "origin/$BASE" >/dev/null 2>&1; then
  while rebase_in_progress; do
    CONFLICTED="$(g diff --name-only --diff-filter=U)"
    UNRESOLVED=""
    while IFS= read -r file; do
      [ -n "$file" ] || continue
      resolve_conflict "$file" || UNRESOLVED="${UNRESOLVED:+$UNRESOLVED$'\n'}$file"
    done <<<"$CONFLICTED"
    if [ -n "$UNRESOLVED" ]; then
      g rebase --abort
      STATUS="conflict"
      FILES="$UNRESOLVED"
      REASON="rebase onto origin/$BASE conflicts in files that are not mechanical"
      finish
    fi
    if [ -z "$CONFLICTED" ]; then
      g rebase --abort
      fail "rebase onto origin/$BASE stopped without a conflict"
    fi
    GIT_EDITOR=true g rebase --continue >/dev/null 2>&1 || true
  done
fi
if [ "$(g rev-parse origin/$BASE)" != "$(g merge-base origin/$BASE HEAD)" ]; then
  fail "branch is not on top of origin/$BASE after the rebase"
fi

# Step 4: install, regenerate, format; each change in its own commit.
commit_tracked() {
  [ -n "$(g status --porcelain --untracked-files=no)" ] || return 0
  g add -u
  g commit --quiet -m "$1"
}

in_work bun install || fail "bun install failed"
if [ "$HAS_GENERATE" = "1" ]; then
  in_work bun run pr-ops:generate || fail "pr-ops:generate failed"
fi
commit_tracked "chore: sync with $BASE"

FORMAT_NOTE=""
if ! in_work bun run pr-ops:format; then
  FORMAT_NOTE="; pr-ops:format exited non-zero, fixes it could not apply are left to the author"
fi
commit_tracked "chore: format"

# Step 5: never add workflow, branch protection or secret changes.
RISKY_AFTER="$(g diff --name-only "origin/$BASE" HEAD | risky_paths)"
RISKY_NEW=""
while IFS= read -r file; do
  [ -n "$file" ] || continue
  printf '%s\n' "$RISKY_BEFORE" | grep -Fxq -- "$file" || RISKY_NEW="${RISKY_NEW:+$RISKY_NEW$'\n'}$file"
done <<<"$RISKY_AFTER"
[ -z "$RISKY_NEW" ] || refuse "diff against $BASE newly touches workflow, branch protection or secret files" "$RISKY_NEW"

HEAD_SHA="$(g rev-parse HEAD)"

# Step 6: push the PR branch only, guarded by the sha seen at the start.
PUSHED=0
if [ "$HEAD_SHA" != "$SHA_BEFORE" ]; then
  COMMITS="$(g rev-list --count "origin/$BASE..$HEAD_SHA")"
  g log --oneline "origin/$BASE..$HEAD_SHA"
  if [ "$DRY_RUN" = 1 ]; then
    REASON="dry run: would push ${SHA_BEFORE:0:7}..${HEAD_SHA:0:7} to $BRANCH (--force-with-lease=$BRANCH:${SHA_BEFORE:0:7}), $COMMITS commit(s) ahead of $BASE$FORMAT_NOTE"
  else
    g push --quiet --force-with-lease="$BRANCH:$SHA_BEFORE" origin "HEAD:refs/heads/$BRANCH" ||
      fail "push to $BRANCH was rejected (branch moved or protected)"
    PUSHED=1
    REASON="pushed ${SHA_BEFORE:0:7}..${HEAD_SHA:0:7} to $BRANCH$FORMAT_NOTE"
  fi
else
  REASON="branch already up to date, nothing to push$FORMAT_NOTE"
fi

# Step 7: open the PR only when asked and none is open.
PR_URL="$(gh pr list -R "$REPO" --head "$BRANCH" --state open --json url --jq '.[0].url // empty')"
if [ -z "$PR_URL" ]; then
  PR_URL="none"
  if [ "$OPEN" = 1 ]; then
    if [ "$DRY_RUN" = 1 ]; then
      REASON="$REASON; would open a PR against $BASE"
    else
      PR_URL="$(gh pr create -R "$REPO" --base "$BASE" --head "$BRANCH" --title "$TITLE" --body-file "$BODY_FILE")" ||
        fail "gh pr create failed"
    fi
  fi
fi

# Step 8: CI. A push already triggers the workflows; otherwise rerun the failed ones, per workflow.
if [ "$DRY_RUN" = 0 ]; then
  ACTIVE_WORKFLOWS="$(gh api "repos/$REPO/actions/workflows" --jq '[.workflows[] | select(.state == "active")] | length')"
  if [ "$ACTIVE_WORKFLOWS" -gt 0 ]; then
    if [ "$PUSHED" = 1 ]; then
      CI="triggered"
    else
      FAILED_RUNS="$(gh run list -R "$REPO" --branch "$BRANCH" --limit 100 \
        --json databaseId,workflowDatabaseId,conclusion,createdAt \
        --jq 'group_by(.workflowDatabaseId) | map(sort_by(.createdAt) | last)
              | .[] | select(.conclusion == "failure" or .conclusion == "timed_out" or .conclusion == "startup_failure")
              | .databaseId')"
      while IFS= read -r run_id; do
        [ -n "$run_id" ] || continue
        if gh run rerun -R "$REPO" "$run_id" --failed; then
          CI="rerun"
        fi
      done <<<"$FAILED_RUNS"
    fi
  fi
fi

STATUS="ok"
finish
