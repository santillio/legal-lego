#!/usr/bin/env bash
# Запуск Legal Lego локально: ставит зависимости и открывает http://localhost:3000
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Нужен Node.js 20+: https://nodejs.org" >&2; exit 1
fi
[ -d node_modules ] || npm ci
URL=http://localhost:3000
( sleep 6; (command -v xdg-open >/dev/null && xdg-open "$URL") || (command -v open >/dev/null && open "$URL") || true ) >/dev/null 2>&1 &
npm run dev
