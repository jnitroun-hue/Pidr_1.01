#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export RELEASE="${1:?Укажите идентификатор версии}"
[[ "$RELEASE" =~ ^[a-f0-9]{40}$ ]]
envfile="$HOME/galvano/production.env"
test -r "$envfile"
domain=$(sed -n 's/^DOMAIN=//p' "$envfile")
[[ "$domain" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]]
compose=(docker compose --env-file "$envfile" -f compose.prod.yaml)
"${compose[@]}" config --quiet
"${compose[@]}" build web
"${compose[@]}" up -d --no-build --wait --wait-timeout 180
curl --fail --silent --show-error --retry 8 --retry-all-errors --max-time 10 "https://$domain/api?health" >/dev/null
curl --fail --silent --show-error --max-time 15 "https://$domain/telegram" >/dev/null
printf '%s\n' "$PWD" > "$HOME/galvano/active-release"
printf 'Готово https://%s/telegram\n' "$domain"
