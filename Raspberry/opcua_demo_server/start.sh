#!/usr/bin/env bash
# Startet den OPC-UA-Demo-Server ohne Docker (Linux/macOS).
# Beim ersten Start wird eine virtuelle Umgebung .venv angelegt.
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -d .venv ]]; then
  python3 -m venv .venv
  .venv/bin/pip install --quiet --upgrade pip
  .venv/bin/pip install --quiet -r requirements.txt
fi
exec .venv/bin/python server.py "$@"
