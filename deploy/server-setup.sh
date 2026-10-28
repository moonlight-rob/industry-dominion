#!/usr/bin/env bash
# Одноразовая настройка на сервере: создаёт .env с секретами, если его ещё нет.
# Запуск: ssh user@server 'bash /opt/industry-dominion/deploy/server-setup.sh'
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  echo ".env уже существует, не трогаю."
else
  umask 077
  printf 'DB_PASSWORD=%s\nJWT_SECRET=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" > .env
  echo ".env создан."
fi

docker compose up -d --build
docker compose ps
