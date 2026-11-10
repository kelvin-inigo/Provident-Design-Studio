#!/bin/sh
# AEL's test server: the share dev server with ONLY the TokenRouter key in its environment.
# The key is read from the main checkout's .env (never from this branch, never printed). The
# rest of that file is left alone on purpose: with no KV / Upstash variables the store stays in
# memory and Drive stays the stand-in, so nothing here can reach the real site's data.
#   sh tools/share-dev/ael-serve.sh [port]      (default 8792)
cd "$(dirname "$0")/../.." || exit 1
ENVF="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/.env"
[ -f "$ENVF" ] || { echo "No .env at $ENVF"; exit 1; }
KEY="$(sed -n 's/^TOKENROUTER_API_KEY=//p' "$ENVF" | head -1 | tr -d "\"'\r")"
[ -n "$KEY" ] || { echo "TOKENROUTER_API_KEY is not in $ENVF"; exit 1; }
TOKENROUTER_API_KEY="$KEY" exec python3 tools/share-dev/serve.py "${1:-8792}"
