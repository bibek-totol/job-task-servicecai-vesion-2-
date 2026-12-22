#!/usr/bin/env bash
# One-click first-time setup & deploy for Servicechai on Ubuntu 24.04 VPS.
# Usage: bash scripts/deploy.sh
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/bibek-totol/job-task-servicecai-vesion-2-.git}"
APP_DIR="${APP_DIR:-/opt/servicechai}"
BRANCH="${BRANCH:-main}"
SWAP_SIZE="${SWAP_SIZE:-2G}"
LOCK_FILE="/tmp/servicechai-deploy.lock"

log()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✔ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m⚠ %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

SUDO=""
if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  command -v sudo >/dev/null 2>&1 || die "Run as root or install sudo."
  SUDO="sudo"
fi

exec 9>"$LOCK_FILE"
flock -n 9 || die "Another deployment is already running."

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

wait_healthy() {
  local container="$1" timeout="${2:-90}" elapsed=0 status=""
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

# 1. Prerequisites
log "Checking system packages & Docker..."
if ! command -v git >/dev/null 2>&1 || ! command -v curl >/dev/null 2>&1 || ! command -v openssl >/dev/null 2>&1; then
  $SUDO apt-get update -qq
  $SUDO apt-get install -y -qq git curl ca-certificates openssl ufw
fi
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | $SUDO sh
  $SUDO systemctl enable --now docker
fi
if ! docker compose version >/dev/null 2>&1; then
  $SUDO apt-get update -qq
  $SUDO apt-get install -y -qq docker-compose-plugin
fi
ok "Docker & Compose ready."

# 2. Swap safety buffer (AGENTS.md reports 0 B swap)
if [[ "$(free -m | awk '/^Swap:/ {print $2}')" -eq 0 ]]; then
  log "Enabling ${SWAP_SIZE} swapfile for safe builds..."
  if [[ ! -f /swapfile ]]; then
    $SUDO fallocate -l "$SWAP_SIZE" /swapfile || $SUDO dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
    $SUDO chmod 600 /swapfile
    $SUDO mkswap /swapfile >/dev/null
  fi
  $SUDO swapon /swapfile || true
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | $SUDO tee -a /etc/fstab >/dev/null
  ok "Swap enabled."
fi

# 3. Firewall (allow SSH before enabling)
if command -v ufw >/dev/null 2>&1; then
  log "Configuring UFW firewall (22, 80, 443)..."
  $SUDO ufw allow 22/tcp >/dev/null
  $SUDO ufw allow 80/tcp >/dev/null
  $SUDO ufw allow 443/tcp >/dev/null
  $SUDO ufw allow 443/udp >/dev/null
  $SUDO ufw status | grep -q "Status: inactive" && $SUDO ufw --force enable >/dev/null
  ok "UFW active."
fi

# 4. Clone or update public GitHub repo
if [[ -d "${APP_DIR}/.git" ]]; then
  log "Updating repo at ${APP_DIR}..."
  git -C "$APP_DIR" fetch origin "$BRANCH"
  git -C "$APP_DIR" checkout "$BRANCH"
  git -C "$APP_DIR" pull --ff-only origin "$BRANCH"
else
  log "Cloning ${REPO_URL} into ${APP_DIR}..."
  $SUDO mkdir -p "$APP_DIR"
  $SUDO chown "$(id -u):$(id -g)" "$APP_DIR"
  git clone --branch "$BRANCH" --single-branch "$REPO_URL" "$APP_DIR"
fi

cd "$APP_DIR"
chmod +x scripts/*.sh 2>/dev/null || true

# If already deployed, perform zero-downtime update instead
if [[ -f ".deploy/active-slot" ]] && docker ps --format '{{.Names}}' | grep -q '^servicechai-caddy$'; then
  log "Existing deployment found — running zero-downtime update..."
  exec 9>&-
  exec bash "${APP_DIR}/scripts/update.sh" --skip-pull
fi

# 5. Create .env.production once (never overwrites)
if [[ ! -f ".env.production" ]]; then
  log "Creating .env.production..."
  ENV_DOMAIN="${DOMAIN:-}"
  ENV_PASSWORD="${SITE_PASSWORD:-}"
  ENV_TEAMS_HR="${TEAMS_WEBHOOK_HR:-}"
  ENV_TEAMS_BUSINESS="${TEAMS_WEBHOOK_Business:-}"

  if [[ -z "$ENV_DOMAIN" && -t 0 ]]; then
    read -r -p "Domain for HTTPS (e.g. servicechai.com, Enter for :80 HTTP): " ENV_DOMAIN
  fi
  ENV_DOMAIN="${ENV_DOMAIN:-:80}"

  if [[ -z "$ENV_PASSWORD" && -t 0 ]]; then
    read -r -s -p "Site password (SITE_PASSWORD): " ENV_PASSWORD
    echo
  fi
  if [[ -z "$ENV_PASSWORD" ]]; then
    ENV_PASSWORD="$(openssl rand -base64 16 | tr -dc 'A-Za-z0-9' | head -c 16)"
    warn "Generated random SITE_PASSWORD — check ${APP_DIR}/.env.production"
  fi

  if [[ -z "$ENV_TEAMS_HR" && -t 0 ]]; then
    read -r -p "Teams HR webhook URL (TEAMS_WEBHOOK_HR, Enter to set later): " ENV_TEAMS_HR
  fi
  if [[ -z "$ENV_TEAMS_BUSINESS" && -t 0 ]]; then
    read -r -p "Teams Business webhook URL (TEAMS_WEBHOOK_Business, Enter to set later): " ENV_TEAMS_BUSINESS
  fi

  ENV_SECRET="$(openssl rand -base64 32 | tr -d '\n')"
  umask 077
  cat > .env.production <<EOF
DOMAIN="${ENV_DOMAIN}"
SITE_PASSWORD="${ENV_PASSWORD}"
SITE_PASSWORD_SECRET="${ENV_SECRET}"
TEAMS_WEBHOOK_HR="${ENV_TEAMS_HR}"
TEAMS_WEBHOOK_Business="${ENV_TEAMS_BUSINESS}"
EOF
  ok ".env.production created."
fi

DOMAIN_VAL="$(read_env .env.production DOMAIN)"
DOMAIN_VAL="${DOMAIN_VAL:-:80}"
FORM_ENDPOINT_VAL="$(read_env .env.production NEXT_PUBLIC_FORM_ENDPOINT)"
TEAMS_HR_VAL="$(read_env .env.production TEAMS_WEBHOOK_HR)"
TEAMS_BIZ_VAL="$(read_env .env.production TEAMS_WEBHOOK_Business)"

if [[ -z "$TEAMS_HR_VAL" ]]; then
  warn "TEAMS_WEBHOOK_HR is empty — /careers/apply will return 500 until configured in .env.production."
fi
if [[ -z "$TEAMS_BIZ_VAL" ]]; then
  warn "TEAMS_WEBHOOK_Business is empty — business/contact forms will return 500 until configured in .env.production."
fi

# 6. Build and launch blue slot + Caddy
IMAGE_TAG="$(git rev-parse --short HEAD)"
log "Building servicechai-web:${IMAGE_TAG}..."
docker build \
  --build-arg "NEXT_PUBLIC_FORM_ENDPOINT=${FORM_ENDPOINT_VAL}" \
  -t "servicechai-web:${IMAGE_TAG}" \
  -t "servicechai-web:latest" \
  .

write_upstream "blue"
printf 'blue\n' > .deploy/active-slot
cat > .deploy/slots.env <<EOF
BLUE_TAG=${IMAGE_TAG}
GREEN_TAG=${IMAGE_TAG}
EOF

log "Starting app-blue..."
DOMAIN="$DOMAIN_VAL" BLUE_TAG="$IMAGE_TAG" GREEN_TAG="$IMAGE_TAG" \
  docker compose --profile blue up -d --no-deps --force-recreate app-blue
wait_healthy "servicechai-app-blue" 90 || die "app-blue failed healthcheck."

log "Starting Caddy reverse proxy..."
DOMAIN="$DOMAIN_VAL" BLUE_TAG="$IMAGE_TAG" GREEN_TAG="$IMAGE_TAG" \
  docker compose up -d caddy
sleep 2
docker compose exec -T caddy caddy validate --config /etc/caddy/Caddyfile >/dev/null

ok "Deployment complete!"
echo "  Active slot : blue (servicechai-web:${IMAGE_TAG})"
if [[ "$DOMAIN_VAL" == ":80" ]]; then
  echo "  URL         : http://$(curl -4fsS --max-time 3 https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')"
  warn "Set DOMAIN in ${APP_DIR}/.env.production for HTTPS (required for login cookies)."
else
  echo "  URL         : https://${DOMAIN_VAL}"
fi
echo "  Zero-downtime update: cd ${APP_DIR} && bash scripts/update.sh"
echo "  Rollback            : cd ${APP_DIR} && bash scripts/rollback.sh"

