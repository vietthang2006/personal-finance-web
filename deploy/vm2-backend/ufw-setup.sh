#!/usr/bin/env bash
# Firewall setup for VM2 (Backend / FastAPI) matching 07-TECH-STACK.md §8.2:
#   - VM1 -> VM2: allow 8000/tcp ONLY from VM1_IP
#   - Internet -> VM2: deny all
#   - Admin SSH -> VM2: allow 22/tcp from ADMIN_CIDR only
#
# Note: Docker publishes ports via iptables before UFW INPUT chain. Always bind
# VM2_BIND_IP to the private LAN IP and enforce matching DOCKER-USER rules if
# VM2 also has a public interface.
#
# Usage:
#   sudo ADMIN_CIDR="203.0.113.10/32" VM1_IP="10.0.0.10" ./ufw-setup.sh
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Run this script as root (sudo)." >&2
  exit 1
fi

ADMIN_CIDR="${ADMIN_CIDR:-${1:-}}"
VM1_IP="${VM1_IP:-${2:-}}"

if [[ -z "${ADMIN_CIDR}" || -z "${VM1_IP}" ]]; then
  echo "ERROR: Set ADMIN_CIDR and VM1_IP (e.g. sudo ADMIN_CIDR=203.0.113.10/32 VM1_IP=10.0.0.10 $0)" >&2
  exit 1
fi

ufw --force reset
ufw default deny incoming
ufw default allow outgoing

ufw allow from "${ADMIN_CIDR}" to any port 22 proto tcp comment "SSH admin only"
ufw allow from "${VM1_IP}" to any port 8000 proto tcp comment "FastAPI API from VM1 only"

ufw --force enable
ufw status verbose
