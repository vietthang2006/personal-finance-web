#!/usr/bin/env bash
# Generate a self-signed X.509 v3 TLS certificate with SANs for VM1 IP-only,
# internal LAN, lab, or sim-3vm environments.
#
# Usage:
#   ./generate-self-signed-cert.sh --ip 10.0.0.10 --ip 127.0.0.1 --domain localhost
#   ./generate-self-signed-cert.sh --domain app.local --days 365 --out-dir ../certs --force
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT_DIR="${SCRIPT_DIR}/../certs"
DAYS=365
KEY_TYPE="ec"
FORCE="false"
DOMAINS=()
IPS=()

usage() {
  cat <<EOF
Usage: $(basename "$0") [OPTIONS]

Generate fullchain.pem and privkey.pem (self-signed X.509 v3 with SANs) for Nginx TLS.

Options:
  --domain <host>     DNS SAN entry (repeatable, e.g. --domain localhost --domain app.local)
  --ip <addr>         IP SAN entry (repeatable, e.g. --ip 127.0.0.1 --ip 10.0.0.10)
  --days <n>          Certificate validity in days (default: 365)
  --out-dir <path>    Output directory (default: deploy/vm1-frontend/certs)
  --key-type <ec|rsa> Key algorithm: ec (P-256, default) or rsa (2048-bit)
  --force             Overwrite existing fullchain.pem / privkey.pem
  -h, --help          Show this help message

If neither --domain nor --ip is specified, defaults to: DNS:localhost, IP:127.0.0.1
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain)
      [[ $# -ge 2 ]] || { echo "ERROR: --domain requires a value" >&2; exit 1; }
      DOMAINS+=("$2")
      shift 2
      ;;
    --ip)
      [[ $# -ge 2 ]] || { echo "ERROR: --ip requires a value" >&2; exit 1; }
      IPS+=("$2")
      shift 2
      ;;
    --days)
      [[ $# -ge 2 ]] || { echo "ERROR: --days requires a value" >&2; exit 1; }
      DAYS="$2"
      shift 2
      ;;
    --out-dir)
      [[ $# -ge 2 ]] || { echo "ERROR: --out-dir requires a value" >&2; exit 1; }
      OUT_DIR="$2"
      shift 2
      ;;
    --key-type)
      [[ $# -ge 2 ]] || { echo "ERROR: --key-type requires a value" >&2; exit 1; }
      KEY_TYPE="$2"
      shift 2
      ;;
    --force)
      FORCE="true"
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

if ! command -v openssl >/dev/null 2>&1; then
  echo "ERROR: 'openssl' is required but not found in PATH." >&2
  exit 1
fi

if ! [[ "$DAYS" =~ ^[0-9]+$ ]] || [[ "$DAYS" -lt 1 ]]; then
  echo "ERROR: --days must be a positive integer (got '${DAYS}')." >&2
  exit 1
fi

if [[ "${#DOMAINS[@]}" -eq 0 && "${#IPS[@]}" -eq 0 ]]; then
  DOMAINS=("localhost")
  IPS=("127.0.0.1")
fi

mkdir -p "$OUT_DIR"
CERT_FILE="${OUT_DIR}/fullchain.pem"
KEY_FILE="${OUT_DIR}/privkey.pem"

if [[ "$FORCE" != "true" ]] && { [[ -e "$CERT_FILE" ]] || [[ -e "$KEY_FILE" ]]; }; then
  echo "ERROR: Existing certificate or key found in ${OUT_DIR}. Re-run with --force to overwrite." >&2
  exit 1
fi

if [[ "${#DOMAINS[@]}" -gt 0 ]]; then
  CN="${DOMAINS[0]}"
else
  CN="${IPS[0]}"
fi

TMP_CFG="$(mktemp)"
trap 'rm -f "$TMP_CFG"' EXIT

{
  cat <<EOF
[req]
default_bits       = 2048
distinguished_name = dn
x509_extensions    = v3_req
prompt             = no

[dn]
O  = Personal Finance Web
OU = VM1 Edge Proxy
CN = ${CN}

[v3_req]
basicConstraints = critical, CA:FALSE
keyUsage         = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName   = @alt_names

[alt_names]
EOF
  idx=1
  for d in "${DOMAINS[@]}"; do
    printf 'DNS.%d = %s\n' "$idx" "$d"
    idx=$((idx + 1))
  done
  idx=1
  for ip in "${IPS[@]}"; do
    printf 'IP.%d = %s\n' "$idx" "$ip"
    idx=$((idx + 1))
  done
} > "$TMP_CFG"

umask 077
case "$KEY_TYPE" in
  ec)
    openssl ecparam -name prime256v1 -genkey -noout -out "$KEY_FILE"
    ;;
  rsa)
    openssl genrsa -out "$KEY_FILE" 2048
    ;;
  *)
    echo "ERROR: Unsupported --key-type '${KEY_TYPE}'. Use 'ec' or 'rsa'." >&2
    exit 1
    ;;
esac

openssl req -new -x509 \
  -key "$KEY_FILE" \
  -out "$CERT_FILE" \
  -days "$DAYS" \
  -sha256 \
  -config "$TMP_CFG" \
  -extensions v3_req

chmod 600 "$KEY_FILE"
chmod 644 "$CERT_FILE"

echo "Generated self-signed TLS certificate:"
echo "  Cert: ${CERT_FILE} (mode 644)"
echo "  Key:  ${KEY_FILE} (mode 600)"
openssl x509 -in "$CERT_FILE" -noout -subject -dates -ext subjectAltName
