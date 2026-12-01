#!/usr/bin/env bash
# Serve the repo root so /probe and /demo share /lib.
set -eu
cd "$(dirname "$0")/.."
PORT="${1:-8787}"
echo "Probe: http://localhost:$PORT/probe/"
echo "Demo:  http://localhost:$PORT/demo/"
exec python3 -m http.server "$PORT" --bind 127.0.0.1
