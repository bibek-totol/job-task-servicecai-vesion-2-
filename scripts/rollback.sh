#!/usr/bin/env bash
# Instant zero-downtime rollback to the previous slot's retained image.
# Usage: bash scripts/rollback.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
LOCK_FILE="/tmp/servicechai-deploy.lock"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-60}"

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()  { printf '\033[1;32m✔ %s\033[0m\n' "$*"; }
die() { printf '\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

exec 9>"$LOCK_FILE"
flock -n 9 || die "Another deployment is already running."

cd "$APP_DIR"

read_env() {
  local file="$1" key="$2" raw=""
  [[ -f "$file" ]] || { echo ""; return; }
  raw="$(grep -E "^[[:space:]]*${key}=" "$file" | tail -n 1 | cut -d'=' -f2- || true)"
  raw="${raw#"${raw%%[![:space:]]*}"}"
  raw="${raw%"${raw##*[![:space:]]}"}"
  if [[ ( "$raw" == \"*\" && "$raw" == *\" ) || ( "$raw" == \'*\' && "$raw" == *\' ) ]]; then
    raw="${raw:1:${#raw}-2}"
  fi
  printf '%s' "$raw"
}

write_upstream() {
  local slot="$1"
  cat > "${APP_DIR}/.deploy/caddy/upstream.caddy.tmp" <<EOF
reverse_proxy app-${slot}:3000 {
	health_uri /api/health
	health_interval 15s
	health_timeout 5s
	lb_try_duration 10s
}
EOF
  mv -f "${APP_DIR}/.deploy/caddy/upstream.caddy.tmp" "${APP_DIR}/.deploy/caddy/upstream.caddy"
}

DOMAIN_VAL="$(read_env .env.production DOMAIN)"
DOMAIN_VAL="${DOMAIN_VAL:-:80}"
ACTIVE_SLOT="$(tr -d '[:space:]' < .deploy/active-slot)"
BLUE_TAG="$(read_env .deploy/slots.env BLUE_TAG)"
GREEN_TAG="$(read_env .deploy/slots.env GREEN_TAG)"

if [[ "$ACTIVE_SLOT" == "blue" ]]; then
  ROLLBACK_SLOT="green"
  ROLLBACK_TAG="$GREEN_TAG"
else
  ROLLBACK_SLOT="blue"
  ROLLBACK_TAG="$BLUE_TAG"
fi

docker image inspect "servicechai-web:${ROLLBACK_TAG}" >/dev/null 2>&1 \
  || die "Rollback image servicechai-web:${ROLLBACK_TAG} not found."

log "Rolling back: ${ACTIVE_SLOT} -> ${ROLLBACK_SLOT} (${ROLLBACK_TAG})"
DOMAIN="$DOMAIN_VAL" BLUE_TAG="$BLUE_TAG" GREEN_TAG="$GREEN_TAG" \
  docker compose --profile "$ROLLBACK_SLOT" up -d --no-deps --force-recreate "app-${ROLLBACK_SLOT}"

elapsed=0
status=""
while (( elapsed < HEALTH_TIMEOUT )); do
  status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "servicechai-app-${ROLLBACK_SLOT}" 2>/dev/null || echo "starting")"
  [[ "$status" == "healthy" ]] && break
  sleep 2
  elapsed=$((elapsed + 2))
done
[[ "$status" == "healthy" ]] || die "Rollback container did not become healthy."

write_upstream "$ROLLBACK_SLOT"
docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile
printf '%s\n' "$ROLLBACK_SLOT" > .deploy/active-slot

sleep 5
DOMAIN="$DOMAIN_VAL" BLUE_TAG="$BLUE_TAG" GREEN_TAG="$GREEN_TAG" \
  docker compose --profile "$ACTIVE_SLOT" stop "app-${ACTIVE_SLOT}" || true

ok "Rolled back cleanly to ${ROLLBACK_SLOT} (${ROLLBACK_TAG})."

