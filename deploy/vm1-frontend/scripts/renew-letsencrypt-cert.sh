#!/usr/bin/env bash
# Non-interactive zero-downtime Let's Encrypt renewal script for VM1.
# Suitable for daily cron execution (e.g. 0 3 * * *).
#
# Usage:
#   ./renew-letsencrypt-cert.sh [--domain app.yourdomain.com] [--compose-dir /opt/personal-finance-web/deploy/vm1-frontend]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_DIR="${SCRIPT_DIR}/.."
DOMAIN=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain)
      [[ $# -ge 2 ]] || { echo "ERROR: --domain requires a value" >&2; exit 1; }
      DOMAIN="$2"
      shift 2
      ;;
    --compose-dir)
      [[ $# -ge 2 ]] || { echo "ERROR: --compose-dir requires a value" >&2; exit 1; }
      COMPOSE_DIR="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage: $(basename "$0") [--domain <fqdn>] [--compose-dir <path>]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

COMPOSE_DIR="$(cd "$COMPOSE_DIR" && pwd)"

if [[ -f "${COMPOSE_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${COMPOSE_DIR}/.env"
  set +a
fi

DOMAIN="${DOMAIN:-${TLS_DOMAIN:-}}"
TLS_CERT_DIR="${TLS_CERT_DIR:-./certs}"
CERTBOT_CONF_DIR="${CERTBOT_CONF_DIR:-./certbot/conf}"

cd "$COMPOSE_DIR"

docker compose --profile certbot run --rm certbot renew \
  --webroot -w /var/www/certbot \
  --quiet

if [[ -z "$DOMAIN" && -d "${CERTBOT_CONF_DIR}/live" ]]; then
  first_dir="$(find "${CERTBOT_CONF_DIR}/live" -mindepth 1 -maxdepth 1 -type d | sort | head -n 1 || true)"
  if [[ -n "$first_dir" ]]; then
    DOMAIN="$(basename "$first_dir")"
  fi
fi

if [[ -z "$DOMAIN" ]]; then
  echo "ERROR: Could not determine certificate domain. Pass --domain <fqdn> or set TLS_DOMAIN in .env." >&2
  exit 1
fi

LIVE_DIR="${CERTBOT_CONF_DIR}/live/${DOMAIN}"
if [[ ! -f "${LIVE_DIR}/fullchain.pem" || ! -f "${LIVE_DIR}/privkey.pem" ]]; then
  echo "ERROR: Live certificate files not found in ${LIVE_DIR}." >&2
  exit 1
fi

needs_reload="false"
if [[ ! -f "${TLS_CERT_DIR}/fullchain.pem" ]] || ! cmp -s "${LIVE_DIR}/fullchain.pem" "${TLS_CERT_DIR}/fullchain.pem"; then
  needs_reload="true"
fi
if [[ ! -f "${TLS_CERT_DIR}/privkey.pem" ]] || ! cmp -s "${LIVE_DIR}/privkey.pem" "${TLS_CERT_DIR}/privkey.pem"; then
  needs_reload="true"
fi

if [[ "$needs_reload" == "true" ]]; then
  mkdir -p "$TLS_CERT_DIR"
  umask 077
  cp -L "${LIVE_DIR}/fullchain.pem" "${TLS_CERT_DIR}/fullchain.pem.tmp"
  cp -L "${LIVE_DIR}/privkey.pem" "${TLS_CERT_DIR}/privkey.pem.tmp"
  chmod 644 "${TLS_CERT_DIR}/fullchain.pem.tmp"
  chmod 600 "${TLS_CERT_DIR}/privkey.pem.tmp"
  mv -f "${TLS_CERT_DIR}/fullchain.pem.tmp" "${TLS_CERT_DIR}/fullchain.pem"
  mv -f "${TLS_CERT_DIR}/privkey.pem.tmp" "${TLS_CERT_DIR}/privkey.pem"

  docker compose exec -T nginx nginx -t
  docker compose exec -T nginx nginx -s reload
  echo "[certbot] Renewed certificate synced for ${DOMAIN} and Nginx reloaded cleanly."
else
  echo "[certbot] Certificate for ${DOMAIN} is still up to date; no Nginx reload needed."
fi
