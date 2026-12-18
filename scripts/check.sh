#!/usr/bin/env bash
# Every check in one command: the same steps as `npm run check` and the `check` job in ci.yml
# (typecheck, lint, tests, build, then the platform's typecheck, tests and build). Under a minute in CI.
# Used by the Stop hook (.claude/hooks/on-stop.sh), by CI and by people. Exits 1 if anything failed.
#
# Tests run on Bun's built-in runner (bun:test); vitest is not installed here (AGENTS.md §2).
# air-radar (Python) needs a geocoding database built from a GeoNames download, so it stays in CI's
# `backend` job.
DEFAULT_BASE=origin/main
set -u
cd "$(dirname "$0")/.." || exit 1

failed=()
log=$(mktemp)
trap 'rm -f "$log"' EXIT

step() {  # step "name" cmd args...
  local name=$1; shift
  local t=$SECONDS
  if "$@" >"$log" 2>&1; then
    echo "PASS  $name ($((SECONDS - t))s)"
  else
    echo "FAIL  $name ($((SECONDS - t))s)"
    tail -n 30 "$log" | sed 's/^/      /'
    failed+=("$name")
  fi
}

# Files this branch changed: vs the base branch, plus uncommitted and new files. Empty without git.
changed_files() {
  command -v git >/dev/null 2>&1 || return 0
  local base=${CHECK_BASE:-$DEFAULT_BASE}
  { git diff --name-only "$base"...HEAD 2>/dev/null || git diff --name-only "$base" HEAD 2>/dev/null
    git diff --name-only HEAD 2>/dev/null; git ls-files --others --exclude-standard 2>/dev/null; } | sort -u
}

finish() {
  if [ ${#failed[@]} -gt 0 ]; then
    echo "CHECK FAILED: ${failed[*]}"
    exit 1
  fi
  echo "CHECK PASSED"
}

if ! command -v bun >/dev/null 2>&1; then
  echo "FAIL  bun is not installed (https://bun.sh); tests use bun:test"
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "....  bun install --frozen-lockfile"
  if ! bun install --frozen-lockfile >"$log" 2>&1; then
    tail -n 15 "$log"
    echo "FAIL  dependencies could not be installed (is the registry reachable?)"
    exit 1
  fi
fi

step "typecheck" bun run typecheck
step "lint and format (eslint)" bun run lint
step "tests (bun test src/)" bun run test
step "build" bun run build
step "platform typecheck" bun run platform:typecheck
step "platform tests" bun run platform:test
step "platform build" bun run platform:build

if changed_files | grep -q '^air-radar/'; then
  echo "NOTE  air-radar changed: its Python tests run in CI's backend job (they need the GeoNames database)"
fi

finish
