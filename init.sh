#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
. ./sdd.config.sh
main="$(cd "$(git rev-parse --path-format=absolute --git-common-dir)/.." && pwd)"
mkdir -p "$main/.sdd/logs"
log="$main/.sdd/logs/init-$(basename "$PWD")-$(date +%Y%m%dT%H%M%S).log"
steps() {
  { [ -z "$SDD_INSTALL" ] || bash -c "$SDD_INSTALL"; } &&
    scripts/resolve-env &&
    scripts/migrate-dev &&
    scripts/run-gates --baseline
}
if steps >"$log" 2>&1; then
  echo "init: pass — $log"
else
  echo "init: fail — $log"
  exit 1
fi
