#!/usr/bin/env bash
set -euo pipefail

# Safe PostgreSQL 17 + MinIO restore & verification script.
# Usage: restore.sh <pg_dump_file> [minio_tar_file]
#
# By default restores into isolated verification targets:
#   TARGET_DB=pfw_restore_verify
#   TARGET_BUCKET=attachments-restore-verify
# Refuses to overwrite SOURCE_DB unless ALLOW_LIVE_OVERWRITE=true is explicitly set.

if [[ $# -lt 1 || $# -gt 2 ]]; then
    printf 'Usage: %s <pg_dump_file> [minio_tar_file]\n' "$0" >&2
    exit 1
fi

PG_DUMP_FILE="$1"
MINIO_TAR_FILE="${2:-}"

BACKUP_MODE="${BACKUP_MODE:-direct}"
PGHOST="${PGHOST:-vm3-postgres}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-${POSTGRES_USER:-pfw_user}}"
PGPASSWORD="${PGPASSWORD:-${POSTGRES_PASSWORD:-}}"
SOURCE_DB="${SOURCE_DB:-${PGDATABASE:-${POSTGRES_DB:-personal_finance_db}}}"
TARGET_DB="${TARGET_DB:-pfw_restore_verify}"
DROP_BEFORE_RESTORE="${DROP_BEFORE_RESTORE:-false}"
ALLOW_LIVE_OVERWRITE="${ALLOW_LIVE_OVERWRITE:-false}"
PG_CONTAINER="${PG_CONTAINER:-vm3-postgres}"

MINIO_SCHEME="${MINIO_SCHEME:-http}"
MINIO_ENDPOINT="${MINIO_ENDPOINT:-http://vm3-minio:9000}"
MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY:-${MINIO_ROOT_USER:-}}"
MINIO_SECRET_KEY="${MINIO_SECRET_KEY:-${MINIO_ROOT_PASSWORD:-}}"
SOURCE_BUCKET="${SOURCE_BUCKET:-${MINIO_BUCKET:-attachments}}"
TARGET_BUCKET="${TARGET_BUCKET:-attachments-restore-verify}"
MINIO_MC_IMAGE="${MINIO_MC_IMAGE:-pgsty/mc:latest}"
DOCKER_NETWORK="${DOCKER_NETWORK:-}"

CORE_TABLES=(
    users
    accounts
    transactions
    transfers
    budgets
    savings_goals
    transaction_attachments
    audit_logs
)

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

verify_checksum_if_present() {
    local target_file="$1"
    local checksum_file="${target_file}.sha256"
    if [[ -f "$checksum_file" ]]; then
        log "Verifying SHA-256 checksum: ${checksum_file}"
        (
            cd "$(dirname "$target_file")"
            sha256sum -c "$(basename "$checksum_file")"
        )
    else
        log "No checksum file found for ${target_file}; skipping SHA-256 verification."
    fi
}

run_psql() {
    local db_name="$1"
    shift
    if [[ "$BACKUP_MODE" == "direct" ]]; then
        PGHOST="$PGHOST" PGPORT="$PGPORT" PGUSER="$PGUSER" PGPASSWORD="$PGPASSWORD" \
            psql -d "$db_name" -v ON_ERROR_STOP=1 "$@"
    else
        docker exec -i -e PGPASSWORD="$PGPASSWORD" "$PG_CONTAINER" \
            psql -U "$PGUSER" -d "$db_name" -v ON_ERROR_STOP=1 "$@"
    fi
}

run_pg_restore() {
    local db_name="$1"
    local dump_file="$2"
    if [[ "$BACKUP_MODE" == "direct" ]]; then
        PGHOST="$PGHOST" PGPORT="$PGPORT" PGUSER="$PGUSER" PGPASSWORD="$PGPASSWORD" \
            pg_restore --clean --if-exists --no-owner --no-privileges -d "$db_name" "$dump_file"
    else
        docker exec -i -e PGPASSWORD="$PGPASSWORD" "$PG_CONTAINER" \
            pg_restore -U "$PGUSER" --clean --if-exists --no-owner --no-privileges -d "$db_name" < "$dump_file"
    fi
}

db_exists() {
    local db_name="$1"
    local found
    found="$(run_psql postgres -tA -c "SELECT 1 FROM pg_database WHERE datname = '${db_name}';")"
    [[ "$found" == "1" ]]
}

get_table_count() {
    local db_name="$1"
    local table_name="$2"
    local exists
    exists="$(run_psql "$db_name" -tA -c "SELECT to_regclass('public.${table_name}') IS NOT NULL;")"
    if [[ "$exists" != "t" ]]; then
        printf 'MISSING'
        return 0
    fi
    run_psql "$db_name" -tA -c "SELECT COUNT(*) FROM public.\"${table_name}\";"
}

[[ -f "$PG_DUMP_FILE" ]] || fail "PostgreSQL dump file not found: ${PG_DUMP_FILE}"
if [[ -n "$MINIO_TAR_FILE" ]]; then
    [[ -f "$MINIO_TAR_FILE" ]] || fail "MinIO archive file not found: ${MINIO_TAR_FILE}"
fi
[[ -n "$PGPASSWORD" ]] || fail "PGPASSWORD must be set."
[[ "$TARGET_DB" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]] || fail "Invalid TARGET_DB identifier: ${TARGET_DB}"
[[ "$SOURCE_DB" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]] || fail "Invalid SOURCE_DB identifier: ${SOURCE_DB}"

if [[ "$TARGET_DB" == "$SOURCE_DB" && "$ALLOW_LIVE_OVERWRITE" != "true" ]]; then
    fail "Refusing to restore into live database '${SOURCE_DB}'. Set TARGET_DB=<separate_db> (default: pfw_restore_verify) or ALLOW_LIVE_OVERWRITE=true."
fi

if [[ "$BACKUP_MODE" == "direct" ]]; then
    command -v psql >/dev/null 2>&1 || fail "psql not found in PATH."
    command -v pg_restore >/dev/null 2>&1 || fail "pg_restore not found in PATH."
elif [[ "$BACKUP_MODE" == "docker" ]]; then
    command -v docker >/dev/null 2>&1 || fail "docker not found in PATH for BACKUP_MODE=docker."
else
    fail "Unsupported BACKUP_MODE='${BACKUP_MODE}'. Expected 'direct' or 'docker'."
fi

TMP_DIR="$(mktemp -d)"
cleanup() {
    rm -rf "$TMP_DIR"
}
trap cleanup EXIT

export MC_CONFIG_DIR="${TMP_DIR}/mc-config"
mkdir -p "$MC_CONFIG_DIR"

verify_checksum_if_present "$PG_DUMP_FILE"
if [[ -n "$MINIO_TAR_FILE" ]]; then
    verify_checksum_if_present "$MINIO_TAR_FILE"
fi

# 1. Prepare target PostgreSQL database
log "Preparing target database '${TARGET_DB}' (drop_before_restore=${DROP_BEFORE_RESTORE})"
if [[ "$DROP_BEFORE_RESTORE" == "true" ]]; then
    if db_exists "$TARGET_DB"; then
        run_psql postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TARGET_DB}' AND pid <> pg_backend_pid();" >/dev/null
        run_psql postgres -c "DROP DATABASE \"${TARGET_DB}\";"
    fi
    run_psql postgres -c "CREATE DATABASE \"${TARGET_DB}\";"
else
    if ! db_exists "$TARGET_DB"; then
        run_psql postgres -c "CREATE DATABASE \"${TARGET_DB}\";"
    fi
fi

log "Ensuring extension btree_gist exists in '${TARGET_DB}'"
run_psql "$TARGET_DB" -c "CREATE EXTENSION IF NOT EXISTS btree_gist;"

log "Running pg_restore into '${TARGET_DB}' from ${PG_DUMP_FILE}"
run_pg_restore "$TARGET_DB" "$PG_DUMP_FILE"

# Ensure btree_gist is present after restore as well
EXT_VERSION="$(run_psql "$TARGET_DB" -tA -c "SELECT extversion FROM pg_extension WHERE extname = 'btree_gist';")"
[[ -n "$EXT_VERSION" ]] || fail "Extension btree_gist is missing in '${TARGET_DB}' after restore."

# 2. Restore MinIO archive if provided
MINIO_RESTORED="false"
RESTORED_OBJECT_COUNT="N/A"
SOURCE_OBJECT_COUNT="N/A"
if [[ -n "$MINIO_TAR_FILE" ]]; then
    [[ -n "$MINIO_ACCESS_KEY" ]] || fail "MINIO_ACCESS_KEY (or MINIO_ROOT_USER) must be set to restore MinIO archive."
    [[ -n "$MINIO_SECRET_KEY" ]] || fail "MINIO_SECRET_KEY (or MINIO_ROOT_PASSWORD) must be set to restore MinIO archive."
    if [[ "$TARGET_BUCKET" == "$SOURCE_BUCKET" && "$ALLOW_LIVE_OVERWRITE" != "true" ]]; then
        fail "Refusing to overwrite live MinIO bucket '${SOURCE_BUCKET}'. Set TARGET_BUCKET=<separate_bucket> or ALLOW_LIVE_OVERWRITE=true."
    fi

    MINIO_URL="$(normalize_minio_url "$MINIO_ENDPOINT")"
    MINIO_EXTRACT_DIR="${TMP_DIR}/minio_extract"
    mkdir -p "$MINIO_EXTRACT_DIR"
    tar -xzf "$MINIO_TAR_FILE" -C "$MINIO_EXTRACT_DIR"

    log "Restoring MinIO archive into bucket '${TARGET_BUCKET}' at ${MINIO_URL}"
    if [[ "$BACKUP_MODE" == "direct" ]] || find_mc_bin >/dev/null 2>&1; then
        MC_BIN="$(find_mc_bin)" || fail "MinIO client (mc/mcli) not found in PATH."
        "$MC_BIN" alias set restore_dst "$MINIO_URL" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" >/dev/null
        "$MC_BIN" mb --ignore-existing "restore_dst/${TARGET_BUCKET}" >/dev/null
        "$MC_BIN" mirror --overwrite "$MINIO_EXTRACT_DIR" "restore_dst/${TARGET_BUCKET}"
        RESTORED_OBJECT_COUNT="$("$MC_BIN" ls --recursive "restore_dst/${TARGET_BUCKET}" 2>/dev/null | awk 'NF {c++} END {print c+0}')"
        if "$MC_BIN" stat "restore_dst/${SOURCE_BUCKET}" >/dev/null 2>&1; then
            SOURCE_OBJECT_COUNT="$("$MC_BIN" ls --recursive "restore_dst/${SOURCE_BUCKET}" 2>/dev/null | awk 'NF {c++} END {print c+0}')"
        fi
    else
        local_net_args=()
        if [[ -n "$DOCKER_NETWORK" ]]; then
            local_net_args+=(--network "$DOCKER_NETWORK")
        fi
        docker run --rm \
            "${local_net_args[@]}" \
            -v "${MINIO_EXTRACT_DIR}:/extract:ro" \
            -e MINIO_URL="$MINIO_URL" \
            -e MINIO_ACCESS_KEY="$MINIO_ACCESS_KEY" \
            -e MINIO_SECRET_KEY="$MINIO_SECRET_KEY" \
            -e TARGET_BUCKET="$TARGET_BUCKET" \
            --entrypoint /bin/sh \
            "$MINIO_MC_IMAGE" \
            -c 'set -e; mc alias set restore_dst "$MINIO_URL" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" >/dev/null; mc mb --ignore-existing "restore_dst/${TARGET_BUCKET}" >/dev/null; mc mirror --overwrite /extract "restore_dst/${TARGET_BUCKET}"'
        RESTORED_OBJECT_COUNT="$(find "$MINIO_EXTRACT_DIR" -type f | wc -l | tr -d '[:space:]')"
    fi
    MINIO_RESTORED="true"
fi

# 3. Verification summary comparing row counts
SOURCE_DB_AVAILABLE="false"
if [[ "$TARGET_DB" != "$SOURCE_DB" ]] && db_exists "$SOURCE_DB"; then
    SOURCE_DB_AVAILABLE="true"
fi

printf '\n=== RESTORE VERIFICATION SUMMARY ===\n'
printf 'Target DB         : %s\n' "$TARGET_DB"
printf 'btree_gist        : INSTALLED (v%s)\n' "$EXT_VERSION"
if [[ "$MINIO_RESTORED" == "true" ]]; then
    printf 'Target Bucket     : %s (restored objects: %s, source bucket '\''%s'\'' objects: %s)\n' \
        "$TARGET_BUCKET" "$RESTORED_OBJECT_COUNT" "$SOURCE_BUCKET" "$SOURCE_OBJECT_COUNT"
else
    printf 'Target Bucket     : SKIPPED (no MinIO tar archive provided)\n'
fi

printf '\n%-25s | %-18s | %-18s | %s\n' "Table" "Source (${SOURCE_DB})" "Restored (${TARGET_DB})" "Status"
printf '%-25s-+-%-18s-+-%-18s-+-%s\n' "-------------------------" "------------------" "------------------" "----------"

MISMATCH_COUNT=0
for tbl in "${CORE_TABLES[@]}"; do
    restored_cnt="$(get_table_count "$TARGET_DB" "$tbl")"
    if [[ "$SOURCE_DB_AVAILABLE" == "true" ]]; then
        source_cnt="$(get_table_count "$SOURCE_DB" "$tbl")"
        if [[ "$source_cnt" == "$restored_cnt" && "$restored_cnt" != "MISSING" ]]; then
            status="MATCH"
        else
            status="DIFF"
            MISMATCH_COUNT=$((MISMATCH_COUNT + 1))
        fi
    else
        source_cnt="N/A"
        if [[ "$restored_cnt" == "MISSING" ]]; then
            status="MISSING"
            MISMATCH_COUNT=$((MISMATCH_COUNT + 1))
        else
            status="OK"
        fi
    fi
    printf '%-25s | %-18s | %-18s | %s\n' "$tbl" "$source_cnt" "$restored_cnt" "$status"
done

printf '\n'
if [[ "$MISMATCH_COUNT" -gt 0 ]]; then
    log "WARNING: ${MISMATCH_COUNT} table(s) showed differences or were missing."
else
    log "Restore verification completed cleanly."
fi
