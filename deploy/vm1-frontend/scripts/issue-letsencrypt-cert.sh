#!/usr/bin/env bash
# Issue an initial Let's Encrypt certificate on VM1 via Certbot HTTP-01 webroot
# and sync fullchain.pem + privkey.pem into ./certs/ for Nginx TLS termination.
#
# Prerequisites:
#   1. DNS A/AAAA record for <domain> points to VM1's public IP.
#   2. UFW/firewall allows TCP 80 and 443 to VM1.
#   3. Nginx is running on port 80 (start with TLS_ENABLED=false for initial bootstrap).
#
# Usage:
#   ./issue-letsencrypt-cert.sh --domain app.yourdomain.com --email admin@yourdomain.com
#   ./issue-letsencrypt-cert.sh --domain app.yourdomain.com --email admin@yourdomain.com --staging
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_DIR="${SCRIPT_DIR}/.."
DOMAIN=""
EMAIL=""
EXTRA_DOMAINS=()
STAGING="false"

usage() {
  cat <<EOF
Usage: $(basename "$0") [OPTIONS]

Issue a Let's Encrypt TLS certificate using Certbot HTTP-01 webroot validation.

Options:
  --domain <fqdn>        Primary domain (defaults to TLS_DOMAIN from .env)
  --extra-domain <fqdn>  Additional SAN domain (repeatable, e.g. www.yourdomain.com)
  --email <addr>         ACME account email (defaults to CERTBOT_EMAIL from .env)
  --compose-dir <path>   Path to deploy/vm1-frontend (default: parent of scripts/)
  --staging              Use Let's Encrypt staging server (safe dry-run, avoids rate limits)
  -h, --help             Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain)
      [[ $# -ge 2 ]] || { echo "ERROR: --domain requires a value" >&2; exit 1; }
      DOMAIN="$2"
      shift 2
      ;;
    --extra-domain)
      [[ $# -ge 2 ]] || { echo "ERROR: --extra-domain requires a value" >&2; exit 1; }
      EXTRA_DOMAINS+=("$2")
      shift 2
      ;;
    --email)
      [[ $# -ge 2 ]] || { echo "ERROR: --email requires a value" >&2; exit 1; }
      EMAIL="$2"
      shift 2
      ;;
    --compose-dir)
      [[ $# -ge 2 ]] || { echo "ERROR: --compose-dir requires a value" >&2; exit 1; }
      COMPOSE_DIR="$2"
      shift 2
      ;;
    --staging)
      STAGING="true"
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

COMPOSE_DIR="$(cd "$COMPOSE_DIR" && pwd)"

# Load defaults from .env without overriding explicit CLI args
if [[ -f "${COMPOSE_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${COMPOSE_DIR}/.env"
  set +a
fi

DOMAIN="${DOMAIN:-${TLS_DOMAIN:-}}"
EMAIL="${EMAIL:-${CERTBOT_EMAIL:-}}"
TLS_CERT_DIR="${TLS_CERT_DIR:-./certs}"
CERTBOT_CONF_DIR="${CERTBOT_CONF_DIR:-./certbot/conf}"
CERTBOT_WEBROOT_DIR="${CERTBOT_WEBROOT_DIR:-./certbot/www}"

if [[ -z "$DOMAIN" || "$DOMAIN" == "app.yourdomain.com" ]]; then
  echo "ERROR: Provide a real domain via --domain <fqdn> or TLS_DOMAIN in .env." >&2
  exit 1
fi

if [[ -z "$EMAIL" || "$EMAIL" == "admin@yourdomain.com" ]]; then
  echo "ERROR: Provide a valid email via --email <addr> or CERTBOT_EMAIL in .env." >&2
  exit 1
fi

cd "$COMPOSE_DIR"
mkdir -p "$TLS_CERT_DIR" "$CERTBOT_CONF_DIR" "$CERTBOT_WEBROOT_DIR"

# Verify Nginx is serving HTTP-01 webroot before requesting a certificate
if ! docker compose ps --status running --services | grep -qx "nginx"; then
  echo "ERROR: Nginx service is not running. Start it first (with TLS_ENABLED=false) via: docker compose up -d nginx" >&2
  exit 1
fi

CERTBOT_ARGS=(
  certonly
  --webroot
  -w /var/www/certbot
  --email "$EMAIL"
  --agree-tos
  --no-eff-email
  --non-interactive
  --keep-until-expiring
  -d "$DOMAIN"
)

for extra in "${EXTRA_DOMAINS[@]}"; do
  CERTBOT_ARGS+=(-d "$extra")
done

if [[ "$STAGING" == "true" ]]; then
  CERTBOT_ARGS+=(--staging)
  echo "[certbot] Running in STAGING mode (certificate will NOT be browser-trusted)."
fi

docker compose --profile certbot run --rm certbot "${CERTBOT_ARGS[@]}"

LIVE_DIR="${CERTBOT_CONF_DIR}/live/${DOMAIN}"
if [[ ! -f "${LIVE_DIR}/fullchain.pem" || ! -f "${LIVE_DIR}/privkey.pem" ]]; then
  echo "ERROR: Expected Let's Encrypt files not found in ${LIVE_DIR}." >&2
  exit 1
fi

umask 077
cp -L "${LIVE_DIR}/fullchain.pem" "${TLS_CERT_DIR}/fullchain.pem.tmp"
cp -L "${LIVE_DIR}/privkey.pem" "${TLS_CERT_DIR}/privkey.pem.tmp"
chmod 644 "${TLS_CERT_DIR}/fullchain.pem.tmp"
chmod 600 "${TLS_CERT_DIR}/privkey.pem.tmp"
mv -f "${TLS_CERT_DIR}/fullchain.pem.tmp" "${TLS_CERT_DIR}/fullchain.pem"
mv -f "${TLS_CERT_DIR}/privkey.pem.tmp" "${TLS_CERT_DIR}/privkey.pem"

echo "Certificate synced to ${TLS_CERT_DIR}/{fullchain.pem,privkey.pem}."
echo ""
echo "Next steps to activate HTTPS on VM1:"
echo "  1. Set TLS_ENABLED=true and TLS_SERVER_NAME=${DOMAIN} in ${COMPOSE_DIR}/.env"
echo "  2. Update CORS_ORIGINS and FRONTEND_BASE_URL to https://${DOMAIN} on VM2"
echo "  3. Recreate Nginx: cd ${COMPOSE_DIR} && docker compose up -d --force-recreate nginx"
echo "  4. Schedule daily auto-renewal via cron: ${SCRIPT_DIR}/renew-letsencrypt-cert.sh"
