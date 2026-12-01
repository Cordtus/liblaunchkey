#!/usr/bin/env bash
# Dump decoded ALSA sequencer events from one port.
# Usage: ./dump.sh            (list ports)
#        ./dump.sh 24:0       (dump that port)
set -u

if [ $# -lt 1 ]; then
  echo "Ports:"
  aconnect -l | sed -n '/^client/,$p'
  echo
  echo "Usage: $0 <client:port>"
  exit 0
fi

echo "Dumping $1 — press controls on the device, Ctrl-C to stop."
exec aseqdump -p "$1"
