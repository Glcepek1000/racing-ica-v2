#!/bin/sh
# AURORA GP — one-shot setup: serve game/ at http://localhost:8080.
# No dependencies, no build step, no network requests.
set -eu
cd "$(dirname "$0")"
exec node serve.ts
