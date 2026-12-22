#!/usr/bin/env bash
# Zero-downtime blue/green update script for Servicechai.
# Usage: bash scripts/update.sh [--branch main] [--skip-pull]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
BRANCH="${BRANCH:-main}"
SKIP_PULL="false"
DRAIN_SECONDS="${DRAIN_SECONDS:-5}"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-90}"
LOCK_FILE="/tmp/servicechai-deploy.lock"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-pull) SKIP_PULL="true"; shift ;;
    --branch) BRANCH="${2:?Missing branch name}"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

log()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✔ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m⚠ %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

exec 9>"$LOCK_FILE"
flock -n 9 || die "Another deployment is already running."

cd "$APP_DIR"
[[ -f ".env.production" ]] || die "Missing .env.production — run scripts/deploy.sh first."
[[ -f ".deploy/active-slot" ]] || die "Missing .deploy/active-slot — run scripts/deploy.sh first."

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
  mkdir -p "${APP_DIR}/.deploy/caddy"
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

write_www_redirect() {
  local domain="$1"
  local dir="${APP_DIR}/.deploy/caddy/redirects"
  mkdir -p "$dir"
  if [[ "$domain" != ":80" && "$domain" != www.* && "$domain" != *:* && "$domain" != *"://"* && "$domain" == *.* && ! "$domain" =~ ^[0-9.]+$ ]]; then
    cat > "${dir}/www.caddy.tmp" <<EOF
www.${domain} {
	redir https://${domain}{uri} permanent
}
EOF
    mv -f "${dir}/www.caddy.tmp" "${dir}/www.caddy"
  else
    rm -f "${dir}/www.caddy"
  fi
}

wait_healthy() {
  local container="$1" timeout="$2" elapsed=0 status=""
  while (( elapsed < timeout )); do
    status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container" 2>/dev/null || echo "starting")"
    [[ "$status" == "healthy" ]] && return 0
    if [[ "$status" == "unhealthy" || "$status" == "exited" || "$status" == "dead" ]]; then
      docker logs --tail 50 "$container" || true
      return 1
    fi
    sleep 3
    elapsed=$((elapsed + 3))
  done
  docker logs --tail 50 "$container" || true
  return 1
}

# 1. Pull latest code from GitHub
if [[ "$SKIP_PULL" == "false" ]]; then
  log "Pulling latest code from origin/${BRANCH}..."
  git fetch origin "$BRANCH"
  git checkout "$BRANCH"
  git pull --ff-only origin "$BRANCH"
fi

DOMAIN_VAL="$(read_env .env.production DOMAIN)"
DOMAIN_VAL="${DOMAIN_VAL:-:80}"
FORM_ENDPOINT_VAL="$(read_env .env.production NEXT_PUBLIC_FORM_ENDPOINT)"
TEAMS_HR_VAL="$(read_env .env.production TEAMS_WEBHOOK_HR)"
TEAMS_BIZ_VAL="$(read_env .env.production TEAMS_WEBHOOK_Business)"

if [[ -z "$TEAMS_HR_VAL" ]]; then
  warn "TEAMS_WEBHOOK_HR is empty in .env.production — /careers/apply will return 500 until set."
fi
if [[ -z "$TEAMS_BIZ_VAL" ]]; then
  warn "TEAMS_WEBHOOK_Business is empty in .env.production — business/contact forms will return 500 until set."
fi

ACTIVE_SLOT="$(tr -d '[:space:]' < .deploy/active-slot)"
BLUE_TAG="$(read_env .deploy/slots.env BLUE_TAG)"
GREEN_TAG="$(read_env .deploy/slots.env GREEN_TAG)"
BLUE_TAG="${BLUE_TAG:-latest}"
GREEN_TAG="${GREEN_TAG:-latest}"

if [[ "$ACTIVE_SLOT" == "blue" ]]; then
  TARGET_SLOT="green"
else
  ACTIVE_SLOT="green"
  TARGET_SLOT="blue"
fi

NEW_TAG="$(git rev-parse --short HEAD)-$(date -u +%Y%m%d%H%M%S)"
if [[ "$TARGET_SLOT" == "blue" ]]; then
  NEW_BLUE_TAG="$NEW_TAG"
  NEW_GREEN_TAG="$GREEN_TAG"
else
  NEW_BLUE_TAG="$BLUE_TAG"
  NEW_GREEN_TAG="$NEW_TAG"
fi

# 2. Build new image while live slot keeps serving
log "Building servicechai-web:${NEW_TAG} (live traffic stays on app-${ACTIVE_SLOT})..."
docker build \
  --build-arg "NEXT_PUBLIC_FORM_ENDPOINT=${FORM_ENDPOINT_VAL}" \
  -t "servicechai-web:${NEW_TAG}" \
  -t "servicechai-web:latest" \
  .

# 3. Boot standby slot & verify health BEFORE cutover
log "Starting standby app-${TARGET_SLOT}..."
DOMAIN="$DOMAIN_VAL" BLUE_TAG="$NEW_BLUE_TAG" GREEN_TAG="$NEW_GREEN_TAG" \
  docker compose --profile "$TARGET_SLOT" up -d --no-deps --force-recreate "app-${TARGET_SLOT}"

if ! wait_healthy "servicechai-app-${TARGET_SLOT}" "$HEALTH_TIMEOUT"; then
  warn "Healthcheck failed — stopping app-${TARGET_SLOT}. Live site untouched on app-${ACTIVE_SLOT}."
  DOMAIN="$DOMAIN_VAL" BLUE_TAG="$NEW_BLUE_TAG" GREEN_TAG="$NEW_GREEN_TAG" \
    docker compose --profile "$TARGET_SLOT" stop "app-${TARGET_SLOT}" || true
  die "Update aborted safely."
fi

# 4. Graceful Caddy switchover
DOMAIN="$DOMAIN_VAL" BLUE_TAG="$NEW_BLUE_TAG" GREEN_TAG="$NEW_GREEN_TAG" \
  docker compose up -d --no-deps caddy
sleep 1

log "Switching traffic: app-${ACTIVE_SLOT} -> app-${TARGET_SLOT}..."
write_upstream "$TARGET_SLOT"
write_www_redirect "$DOMAIN_VAL"

if ! docker compose exec -T caddy caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then
  write_upstream "$ACTIVE_SLOT"
  die "Caddy config invalid; kept traffic on app-${ACTIVE_SLOT}."
fi

docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile

if ! docker compose exec -T caddy wget -q --spider "http://app-${TARGET_SLOT}:3000/api/health"; then
  write_upstream "$ACTIVE_SLOT"
  docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile
  die "Post-reload check failed; reverted to app-${ACTIVE_SLOT}."
fi

printf '%s\n' "$TARGET_SLOT" > .deploy/active-slot
cat > .deploy/slots.env <<EOF
BLUE_TAG=${NEW_BLUE_TAG}
GREEN_TAG=${NEW_GREEN_TAG}
EOF

# 5. Drain & stop old slot, prune dangling layers
log "Draining app-${ACTIVE_SLOT} for ${DRAIN_SECONDS}s..."
sleep "$DRAIN_SECONDS"
DOMAIN="$DOMAIN_VAL" BLUE_TAG="$NEW_BLUE_TAG" GREEN_TAG="$NEW_GREEN_TAG" \
  docker compose --profile "$ACTIVE_SLOT" stop "app-${ACTIVE_SLOT}" || true

docker image prune -f >/dev/null || true
docker images --format '{{.Repository}}:{{.Tag}}' servicechai-web \
  | grep -v ':latest$' \
  | grep -v ":${NEW_BLUE_TAG}$" \
  | grep -v ":${NEW_GREEN_TAG}$" \
  | tail -n +2 \
  | xargs -r docker rmi >/dev/null 2>&1 || true

FAILED_COUNT="$(docker exec "servicechai-app-${TARGET_SLOT}" sh -c 'ls -1 /app/data/queue/failed/*.json 2>/dev/null | wc -l' 2>/dev/null | tr -d '[:space:]' || echo "0")"
if [[ "${FAILED_COUNT:-0}" -gt 0 ]]; then
  warn "${FAILED_COUNT} failed Teams job(s) found in /app/data/queue/failed/ — inspect container volume."
fi

ok "Zero-downtime update complete! Active: ${TARGET_SLOT} (${NEW_TAG})."

