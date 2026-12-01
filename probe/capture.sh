#!/usr/bin/env bash
# Capture decoded MIDI from every Launchkey port for N seconds.
# Usage: ./capture.sh [seconds] [outdir]
set -u
SECS="${1:-180}"
OUT="${2:-/tmp/opencode/capture-$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$OUT"

# Find the Launchkey sequencer client and its ports.
CLIENT=$(aconnect -l | sed -n "s/^client \([0-9][0-9]*\): 'USB Device 0x1235[^']*'.*/\1/p" | head -1)
if [ -z "${CLIENT:-}" ]; then
  echo "No Launchkey sequencer client found. Run ./list-midi.sh." >&2
  exit 1
fi

echo "Capturing client $CLIENT for ${SECS}s into $OUT"
pids=()
for port in 0 1; do
  aseqdump -p "$CLIENT:$port" > "$OUT/seq$port.txt" 2>&1 &
  pids+=($!)
done

sleep "$SECS"
for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done
wait 2>/dev/null
echo "$OUT"
