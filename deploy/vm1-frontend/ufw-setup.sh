#!/usr/bin/env bash
# Firewall setup for VM1 (Frontend / Nginx) matching 07-TECH-STACK.md §8.2:
#   - Internet -> VM1: allow 80/tcp, 443/tcp only
#   - Admin SSH -> VM1: allow 22/tcp from ADMIN_CIDR only
#   - All other incoming traffic: deny
#
# Usage:
#   sudo ADMIN_CIDR="203.0.113.10/32" ./ufw-setup.sh
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Run this script as root (sudo)." >&2
  exit 1
fi

ADMIN_CIDR="${ADMIN_CIDR:-${1:-}}"
if [[ -z "${ADMIN_CIDR}" ]]; then
  echo "ERROR: Set ADMIN_CIDR (e.g. sudo ADMIN_CIDR=203.0.113.10/32 $0)" >&2
  exit 1
fi

ufw --force reset
ufw default deny incoming
ufw default allow outgoing

ufw allow from "${ADMIN_CIDR}" to any port 22 proto tcp comment "SSH admin only"
ufw allow 80/tcp comment "HTTP public (Nginx)"
ufw allow 443/tcp comment "HTTPS public (Nginx)"

ufw --force enable
ufw status verbose
