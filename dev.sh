#!/usr/bin/env bash
# Run the backend (http://localhost:8000) and the website (http://localhost:3000) together.
# Ctrl+C stops both. If one stops, so does the other.

set -euo pipefail
cd "$(dirname "$0")"

export COOKIE_SECURE=false

[ -d web/node_modules ] || npm --prefix web ci

set -m
pids=()
stop() {
  trap - EXIT INT TERM
  for pid in "${pids[@]}"; do kill -TERM -- "-$pid" 2>/dev/null || true; done
  wait 2>/dev/null || true
}
trap stop EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

uv run fastapi dev app/main.py </dev/null &
pids+=($!)
npm --prefix web run dev </dev/null &
pids+=($!)

while kill -0 "${pids[0]}" 2>/dev/null && kill -0 "${pids[1]}" 2>/dev/null; do sleep 1; done
echo "One of the servers stopped, so the other is being stopped too." >&2
exit 1
