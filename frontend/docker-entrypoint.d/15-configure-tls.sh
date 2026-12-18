#!/bin/sh
set -eu

# Runs before nginx's built-in 20-envsubst-on-templates.sh to select either
# the HTTP-only template (default / Cloudflare Tunnel mode) or the hardened
# HTTPS/TLS template (ports 80->443).
TLS_ENABLED_LC="$(printf '%s' "${TLS_ENABLED:-false}" | tr '[:upper:]' '[:lower:]')"
CERT_FILE="/etc/nginx/certs/fullchain.pem"
KEY_FILE="/etc/nginx/certs/privkey.pem"
TARGET_TEMPLATE="/etc/nginx/templates/default.conf.template"

case "$TLS_ENABLED_LC" in
  true|1|yes|on)
    if [ ! -r "$CERT_FILE" ] || [ ! -r "$KEY_FILE" ]; then
      echo "ERROR: TLS_ENABLED=true but TLS certificate or key is missing/unreadable:" >&2
      echo "  Expected: $CERT_FILE and $KEY_FILE" >&2
      echo "  Provision certificates via Let's Encrypt (deploy/vm1-frontend/scripts/issue-letsencrypt-cert.sh)," >&2
      echo "  Cloudflare Origin CA, or generate a self-signed SAN cert (deploy/vm1-frontend/scripts/generate-self-signed-cert.sh)." >&2
      exit 1
    fi
    if [ ! -s "$CERT_FILE" ] || [ ! -s "$KEY_FILE" ]; then
      echo "ERROR: TLS_ENABLED=true but $CERT_FILE or $KEY_FILE is empty." >&2
      exit 1
    fi
    echo "[entrypoint] TLS_ENABLED=true -> activating hardened HTTPS/TLS Nginx template (80 -> 443)."
    cp /etc/nginx/templates-available/tls.conf.template "$TARGET_TEMPLATE"
    ;;
  false|0|no|off|"")
    echo "[entrypoint] TLS_ENABLED=false -> activating HTTP-only Nginx template (port 80)."
    cp /etc/nginx/templates-available/http.conf.template "$TARGET_TEMPLATE"
    ;;
  *)
    echo "ERROR: Invalid TLS_ENABLED value '${TLS_ENABLED}'. Expected 'true' or 'false'." >&2
    exit 1
    ;;
esac
