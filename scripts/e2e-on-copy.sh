#!/usr/bin/env bash
# Runs the Playwright smoke tests against a disposable copy of the API:
# my-cachifa-backend/scripts/test-migration-on-copy.sh dumps production read-only, loads
# it into a throwaway Postgres, starts the API on 127.0.0.1:3001 with a random key,
# runs the tests, cleans up and checks that production did not change.
#
#   pnpm e2e:copy                 all the smoke tests
#   pnpm e2e:copy -g "Gastos"     extra arguments go to `playwright test`
#
# CACHIFA_BACKEND_DIR points at another backend checkout (default: the sibling repo).
set -euo pipefail

web_dir="$(cd "$(dirname "$0")/.." && pwd)"
backend_dir="${CACHIFA_BACKEND_DIR:-$web_dir/../my-cachifa-backend}"

exec "$backend_dir/scripts/test-migration-on-copy.sh" -- \
  sh -c 'cd "$0" && exec pnpm exec playwright test "$@"' "$web_dir" "$@"
