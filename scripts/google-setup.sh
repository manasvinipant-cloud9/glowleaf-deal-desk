#!/usr/bin/env bash
# Interactive one-time Gmail OAuth setup. Run from the repo root:  bash scripts/google-setup.sh
# Asks for the OAuth client id and secret (the secret is not echoed), saves them and the
# refresh token to .env.local (gitignored), and runs the Google sign-in.
set -euo pipefail
cd "$(dirname "$0")/.."

read -r -p "Paste your Google Client ID: " GOOGLE_CLIENT_ID
read -r -s -p "Paste your Google Client secret (hidden): " GOOGLE_CLIENT_SECRET
echo
if [ -z "$GOOGLE_CLIENT_ID" ] || [ -z "$GOOGLE_CLIENT_SECRET" ]; then echo "Both values are required."; exit 1; fi

touch .env.local
grep -v -E '^(GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET)=' .env.local > .env.local.tmp || true
{ cat .env.local.tmp; echo "GOOGLE_CLIENT_ID=$GOOGLE_CLIENT_ID"; echo "GOOGLE_CLIENT_SECRET=$GOOGLE_CLIENT_SECRET"; } > .env.local
rm -f .env.local.tmp
echo "Saved client id and secret to .env.local"

export GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET
OUT=$(mktemp)
npm run --silent google-auth | tee "$OUT"
TOKEN=$(grep -E '^GOOGLE_REFRESH_TOKEN=' "$OUT" | tail -1 || true)
rm -f "$OUT"
if [ -n "$TOKEN" ]; then
  grep -v -E '^GOOGLE_REFRESH_TOKEN=' .env.local > .env.local.tmp || true
  { cat .env.local.tmp; echo "$TOKEN"; } > .env.local
  rm -f .env.local.tmp
  echo
  echo "Done. The refresh token is saved in .env.local. You can tell Claude to continue."
else
  echo "No refresh token was received. Tell Claude what the page said."
  exit 1
fi
