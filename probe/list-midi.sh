#!/usr/bin/env bash
# List every MIDI surface the kernel exposes. Run this with the keyboard plugged in.
set -u

echo "== ALSA raw MIDI =="
amidi -l

echo
echo "== ALSA sequencer =="
aconnect -l

echo
echo "== USB devices (Novation/Focusrite vendor 1235) =="
lsusb | grep -iE 'novation|focusrite|1235:' || echo "  none matched"

echo
echo "== Sound cards =="
grep -E '^[[:space:]]*[0-9]+ \[' /proc/asound/cards 2>/dev/null || true

echo
echo "== UMP / MIDI 2.0 endpoints =="
ls /proc/asound/card*/ump* 2>/dev/null || echo "  none"

echo
echo "== Raw descriptor IDs =="
found=0
for d in /dev/snd/midiC*D*; do
  if [ -e "$d" ]; then echo "  $d"; found=1; fi
done
[ "$found" -eq 0 ] && echo "  none"
