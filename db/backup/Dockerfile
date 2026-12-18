# Lightweight backup/restore utility image for PostgreSQL 17 + MinIO (no Docker socket required).
# Uses Alpine 3.21 because postgresql17-client is packaged natively starting in Alpine 3.21
# alongside minio-client (mcli), supporting both amd64 and arm64 cleanly.
FROM alpine:3.21

RUN apk add --no-cache \
        postgresql17-client \
        minio-client \
        bash \
        curl \
        tar \
        coreutils \
        ca-certificates \
    && ln -sf /usr/bin/mcli /usr/local/bin/mc \
    && mkdir -p /backups /scripts \
    && pg_dump --version \
    && pg_restore --version \
    && mc --version

ENV MC_CONFIG_DIR=/tmp/.mc \
    BACKUP_MODE=direct \
    BACKUP_DIR=/backups

WORKDIR /backups

CMD ["/bin/bash", "/scripts/backup.sh"]
