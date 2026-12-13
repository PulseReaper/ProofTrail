#!/usr/bin/env bash
# Assemble the shared Lambda layer: prooftrail package + pure-Python dependencies (altcha).
# Everything is pure Python, so it runs on arm64 or x86_64 and needs no 'sam build' / python3.12 / Docker.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LAYER="$ROOT/backend/layer"
rm -rf "$LAYER"
mkdir -p "$LAYER/python"
cp -r "$ROOT/backend/common/python/prooftrail" "$LAYER/python/prooftrail"
if python3 -m pip install --quiet --disable-pip-version-check --no-compile --target "$LAYER/python" -r "$ROOT/backend/common/python/requirements.txt"; then
  :
else
  echo "pip could not install layer dependencies (altcha)." >&2
  exit 1
fi
find "$LAYER" -name '__pycache__' -type d -prune -exec rm -rf {} +
rm -rf "$LAYER"/python/*.dist-info "$LAYER"/python/bin
echo "Layer assembled at $LAYER ($(du -sh "$LAYER" | cut -f1))"
