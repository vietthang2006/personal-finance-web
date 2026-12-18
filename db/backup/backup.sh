#!/usr/bin/env bash
set -euo pipefail

# Automated backup for PostgreSQL 17 + MinIO bucket.
# Supports:
#   BACKUP_MODE=direct (default): runs pg_dump and mc directly (inside vm3-backup container or host with tools)
#   BACKUP_MODE=docker: runs pg_dump via `docker exec` into PG_CONTAINER and mc via host binary or minio/mc container

BACKUP_MODE="${BACKUP_MODE:-direct}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-${BACKUP_RETENTION_DAYS:-7}}"

PGHOST="${PGHOST:-vm3-postgres}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-${POSTGRES_USER:-pfw_user}}"
PGPASSWORD="${PGPASSWORD:-${POSTGRES_PASSWORD:-}}"
PGDATABASE="${PGDATABASE:-${POSTGRES_DB:-personal_finance_db}}"
PG_CONTAINER="${PG_CONTAINER:-vm3-postgres}"

MINIO_SCHEME="${MINIO_SCHEME:-http}"
MINIO_ENDPOINT="${MINIO_ENDPOINT:-http://vm3-minio:9000}"
MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY:-${MINIO_ROOT_USER:-}}"
MINIO_SECRET_KEY="${MINIO_SECRET_KEY:-${MINIO_ROOT_PASSWORD:-}}"
MINIO_BUCKET="${MINIO_BUCKET:-attachments}"
MINIO_MC_IMAGE="${MINIO_MC_IMAGE:-pgsty/mc:latest}"
DOCKER_NETWORK="${DOCKER_NETWORK:-}"

log() {
    printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

fail() {
    printf '[%s] ERROR: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2
    exit 1
}

normalize_minio_url() {
    local ep="$1"
    if [[ "$ep" == http://* || "$ep" == https://* ]]; then
        printf '%s' "$ep"
    else
        printf '%s://%s' "$MINIO_SCHEME" "$ep"
    fi
}

find_mc_bin() {
    if command -v mc >/dev/null 2>&1; then
        command -v mc
    elif command -v mcli >/dev/null 2>&1; then
        command -v mcli
    else
        return 1
    fi
}

[[ -n "$PGPASSWORD" ]] || fail "PGPASSWORD must be set."
[[ -n "$MINIO_ACCESS_KEY" ]] || fail "MINIO_ACCESS_KEY (or MINIO_ROOT_USER) must be set."
[[ -n "$MINIO_SECRET_KEY" ]] || fail "MINIO_SECRET_KEY (or MINIO_ROOT_PASSWORD) must be set."
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || fail "RETENTION_DAYS must be a non-negative integer, got: ${RETENTION_DAYS}"

mkdir -p "$BACKUP_DIR"

TS="$(date -u +%Y%m%d_%H%M%S)"
PG_DUMP_FILE="${BACKUP_DIR}/pg_${PGDATABASE}_${TS}.dump"
MINIO_TAR_FILE="${BACKUP_DIR}/minio_${MINIO_BUCKET}_${TS}.tar.gz"
MINIO_URL="$(normalize_minio_url "$MINIO_ENDPOINT")"

TMP_DIR="$(mktemp -d)"
cleanup() {
    rm -rf "$TMP_DIR"
}
trap cleanup EXIT

export MC_CONFIG_DIR="${TMP_DIR}/mc-config"
mkdir -p "$MC_CONFIG_DIR"

log "Starting backup (mode=${BACKUP_MODE}, db=${PGDATABASE}, bucket=${MINIO_BUCKET}, dir=${BACKUP_DIR})"

# 1. PostgreSQL custom-format compressed dump
case "$BACKUP_MODE" in
    direct)
        command -v pg_dump >/dev/null 2>&1 || fail "pg_dump not found in PATH."
        export PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE
        pg_dump -Fc -Z 6 -f "$PG_DUMP_FILE"
        ;;
    docker)
        command -v docker >/dev/null 2>&1 || fail "docker not found in PATH for BACKUP_MODE=docker."
        docker exec -e PGPASSWORD="$PGPASSWORD" "$PG_CONTAINER" \
            pg_dump -U "$PGUSER" -d "$PGDATABASE" -Fc -Z 6 > "$PG_DUMP_FILE"
        ;;
    *)
        fail "Unsupported BACKUP_MODE='${BACKUP_MODE}'. Expected 'direct' or 'docker'."
        ;;
esac

[[ -s "$PG_DUMP_FILE" ]] || fail "PostgreSQL dump file is empty: ${PG_DUMP_FILE}"
(
    cd "$BACKUP_DIR"
    sha256sum "$(basename "$PG_DUMP_FILE")" > "$(basename "$PG_DUMP_FILE").sha256"
)
log "PostgreSQL dump created: ${PG_DUMP_FILE} ($(du -h "$PG_DUMP_FILE" | awk '{print $1}'))"

# 2. MinIO bucket mirror + tar.gz archive
MINIO_STAGE_DIR="${TMP_DIR}/minio_${MINIO_BUCKET}"
mkdir -p "$MINIO_STAGE_DIR"

mirror_minio_direct() {
    local mc_bin
    mc_bin="$(find_mc_bin)" || fail "MinIO client (mc/mcli) not found in PATH."
    "$mc_bin" alias set backup_src "$MINIO_URL" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" >/dev/null
    if "$mc_bin" stat "backup_src/${MINIO_BUCKET}" >/dev/null 2>&1; then
        "$mc_bin" mirror --overwrite "backup_src/${MINIO_BUCKET}" "$MINIO_STAGE_DIR"
    else
        log "WARNING: MinIO bucket '${MINIO_BUCKET}' does not exist yet; creating empty archive."
    fi
}

mirror_minio_docker() {
    if find_mc_bin >/dev/null 2>&1; then
        mirror_minio_direct
        return 0
    fi
    command -v docker >/dev/null 2>&1 || fail "Neither mc nor docker found in PATH."
    local -a net_args=()
    if [[ -n "$DOCKER_NETWORK" ]]; then
        net_args+=(--network "$DOCKER_NETWORK")
    fi
    docker run --rm \
        "${net_args[@]}" \
        -v "${MINIO_STAGE_DIR}:/stage" \
        -e MINIO_URL="$MINIO_URL" \
        -e MINIO_ACCESS_KEY="$MINIO_ACCESS_KEY" \
        -e MINIO_SECRET_KEY="$MINIO_SECRET_KEY" \
        -e MINIO_BUCKET="$MINIO_BUCKET" \
        --entrypoint /bin/sh \
        "$MINIO_MC_IMAGE" \
        -c 'set -e; mc alias set backup_src "$MINIO_URL" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" >/dev/null; if mc stat "backup_src/${MINIO_BUCKET}" >/dev/null 2>&1; then mc mirror --overwrite "backup_src/${MINIO_BUCKET}" /stage; fi'
}

if [[ "$BACKUP_MODE" == "direct" ]]; then
    mirror_minio_direct
else
    mirror_minio_docker
fi

MINIO_OBJECT_COUNT="$(find "$MINIO_STAGE_DIR" -type f | wc -l | tr -d '[:space:]')"
tar -C "$MINIO_STAGE_DIR" -czf "$MINIO_TAR_FILE" .
(
    cd "$BACKUP_DIR"
    sha256sum "$(basename "$MINIO_TAR_FILE")" > "$(basename "$MINIO_TAR_FILE").sha256"
)
log "MinIO archive created: ${MINIO_TAR_FILE} (objects=${MINIO_OBJECT_COUNT}, size=$(du -h "$MINIO_TAR_FILE" | awk '{print $1}'))"

# 3. Retention pruning
PRUNED_COUNT="$(
    find "$BACKUP_DIR" -maxdepth 1 -type f \
        \( -name 'pg_*.dump' -o -name 'pg_*.dump.sha256' -o -name 'minio_*.tar.gz' -o -name 'minio_*.tar.gz.sha256' \) \
        -mtime +"$RETENTION_DAYS" -print -delete | wc -l | tr -d '[:space:]'
)"
log "Retention cleanup complete (retention_days=${RETENTION_DAYS}, pruned_files=${PRUNED_COUNT})"

printf '\n=== BACKUP SUMMARY ===\n'
printf 'Timestamp (UTC) : %s\n' "$TS"
printf 'PG Dump         : %s\n' "$PG_DUMP_FILE"
printf 'PG SHA-256      : %s\n' "$(cat "${PG_DUMP_FILE}.sha256")"
printf 'MinIO Archive   : %s\n' "$MINIO_TAR_FILE"
printf 'MinIO SHA-256   : %s\n' "$(cat "${MINIO_TAR_FILE}.sha256")"
printf 'MinIO Objects   : %s\n' "$MINIO_OBJECT_COUNT"
