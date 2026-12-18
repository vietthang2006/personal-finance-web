#!/usr/bin/env bash
# Firewall setup for VM3 (Data Tier: PostgreSQL 17 + MinIO) matching 07-TECH-STACK.md §8.2:
#   - VM2 -> VM3: allow 5432/tcp (PostgreSQL) and 9000/tcp (MinIO API) ONLY from VM2_IP
#   - VM1 -> VM3: deny all (Frontend must never connect to DB/MinIO)
#   - Internet -> VM3: deny all
#   - MinIO console (9001/tcp): never published or allowed
#   - Admin SSH -> VM3: allow 22/tcp from ADMIN_CIDR only
#
# Note: Docker publishes ports via iptables before UFW INPUT chain. Always bind
# VM3_BIND_IP to the private LAN IP and enforce matching DOCKER-USER rules if
# VM3 also has a public interface.
#
# Usage:
#   sudo ADMIN_CIDR="203.0.113.10/32" VM2_IP="10.0.0.20" ./ufw-setup.sh
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Run this script as root (sudo)." >&2
  exit 1
fi

ADMIN_CIDR="${ADMIN_CIDR:-${1:-}}"
VM2_IP="${VM2_IP:-${2:-}}"

if [[ -z "${ADMIN_CIDR}" || -z "${VM2_IP}" ]]; then
  echo "ERROR: Set ADMIN_CIDR and VM2_IP (e.g. sudo ADMIN_CIDR=203.0.113.10/32 VM2_IP=10.0.0.20 $0)" >&2
  exit 1
fi

ufw --force reset
ufw default deny incoming
ufw default allow outgoing

ufw allow from "${ADMIN_CIDR}" to any port 22 proto tcp comment "SSH admin only"
ufw allow from "${VM2_IP}" to any port 5432 proto tcp comment "PostgreSQL from VM2 only"
ufw allow from "${VM2_IP}" to any port 9000 proto tcp comment "MinIO S3 API from VM2 only"

ufw --force enable
ufw status verbose
