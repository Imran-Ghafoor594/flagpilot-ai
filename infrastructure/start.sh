#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] || node scripts/init.mjs
docker compose up -d --wait
