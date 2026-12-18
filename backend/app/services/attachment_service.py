from io import BytesIO
import logging
import os
from pathlib import Path
import re
from typing import Any
from uuid import UUID, uuid4

from minio.error import S3Error
from sqlalchemy.orm import Session

from app.models.transaction import TransactionAttachment
from app.repositories import AttachmentRepository, TransactionRepository


logger = logging.getLogger(__name__)


MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024  # 10MB
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/jpg", "application/pdf"}


class AttachmentServiceError(Exception):
    pass


class AttachmentNotFoundError(AttachmentServiceError):
    pass


class AttachmentValidationError(AttachmentServiceError):
    pass


class AttachmentPayloadTooLargeError(AttachmentServiceError):
    pass


class AttachmentService:
    def __init__(
        self,
        db: Session | None = None,
        attachment_repo: AttachmentRepository | None = None,
        transaction_repo: TransactionRepository | None = None,
        storage_dir: Path | str = "uploads/attachments",
        minio_client: Any | None = None,
        minio_bucket: str | None = None,
    ) -> None:
        if attachment_repo is not None:
            self.attachment_repo = attachment_repo
            self.db = attachment_repo.db
        elif db is not None:
            self.db = db
            self.attachment_repo = AttachmentRepository(db)
        else:
            raise ValueError("Either db or attachment_repo must be provided to AttachmentService")

        self.transaction_repo = transaction_repo or TransactionRepository(self.db)
        self.minio_client = minio_client
        self.minio_bucket = minio_bucket or "attachments"
        self.storage_dir = Path(storage_dir)
        if self.minio_client is None:
            self.storage_dir.mkdir(parents=True, exist_ok=True)

    def _sanitize_filename(self, filename: str) -> str:
        name = os.path.basename(filename)
        cleaned = re.sub(r"[^A-Za-z0-9_.-]", "_", name)
        return cleaned[:200] or "attachment.bin"

    def _validate_file_signature(self, ext: str, mime_type: str, content: bytes) -> str:
        normalized_mime = (mime_type or "").split(";", 1)[0].strip().lower()
        if normalized_mime not in ALLOWED_MIME_TYPES:
            raise AttachmentValidationError("Unsupported attachment MIME type")

        if ext in {".jpg", ".jpeg"}:
            if not content.startswith(b"\xff\xd8\xff"):
                raise AttachmentValidationError("File content does not match JPEG format")
            if normalized_mime not in {"image/jpeg", "image/jpg"}:
                raise AttachmentValidationError("MIME type does not match JPEG extension")
        elif ext == ".png":
            if not content.startswith(b"\x89PNG\r\n\x1a\n"):
                raise AttachmentValidationError("File content does not match PNG format")
            if normalized_mime != "image/png":
                raise AttachmentValidationError("MIME type does not match PNG extension")
        elif ext == ".pdf":
            if not content.startswith(b"%PDF-"):
                raise AttachmentValidationError("File content does not match PDF format")
            if normalized_mime != "application/pdf":
                raise AttachmentValidationError("MIME type does not match PDF extension")

        return normalized_mime

    def _resolve_safe_path(self, storage_key: str) -> Path:
        base_dir = self.storage_dir.resolve()
        candidate = (base_dir / storage_key).resolve()
        if not candidate.is_relative_to(base_dir) or candidate == base_dir:
            raise AttachmentValidationError("Invalid attachment storage path")
        return candidate

    def _validate_object_key(self, storage_key: str) -> str:
        if (
            not storage_key
            or storage_key.startswith("/")
            or "\\" in storage_key
            or ".." in storage_key
            or "\x00" in storage_key
        ):
            raise AttachmentValidationError("Invalid attachment storage key")
        return storage_key

    def _ensure_minio_bucket(self, minio_client: Any, bucket: str) -> None:
        if not minio_client.bucket_exists(bucket):
            try:
                minio_client.make_bucket(bucket)
            except S3Error as exc:
                if exc.code not in {"BucketAlreadyOwnedByYou", "BucketAlreadyExists"}:
                    raise

    def upload_attachment(
        self,
        user_id: UUID,
        transaction_id: UUID,
        file_name: str,
        mime_type: str,
        content: bytes,
    ) -> TransactionAttachment:
        tx = self.transaction_repo.get_by_id(transaction_id, user_id)
        if tx is None:
            raise AttachmentNotFoundError("Transaction not found")

        # Validate max 5 attachments per transaction
        existing_attachments = self.attachment_repo.list_by_transaction(transaction_id)
        if isinstance(existing_attachments, list) and len(existing_attachments) >= 5:
            raise AttachmentValidationError("Cannot upload more than 5 attachments per transaction")

        # Validate file size
        size_bytes = len(content)
        if size_bytes > MAX_ATTACHMENT_SIZE_BYTES:
            raise AttachmentPayloadTooLargeError("Attachment size exceeds maximum limit of 10MB")
        if size_bytes == 0:
            raise AttachmentValidationError("Cannot upload an empty file")

        # Validate format, MIME type, and file magic bytes
        safe_name = self._sanitize_filename(file_name)
        ext = os.path.splitext(safe_name)[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise AttachmentValidationError("Only jpg, jpeg, png, and pdf files are allowed")
        validated_mime = self._validate_file_signature(ext, mime_type, content)

        minio_client = getattr(self, "minio_client", None)
        minio_bucket = getattr(self, "minio_bucket", None) or "attachments"
        file_path: Path | None = None

        if minio_client is not None:
            storage_key = f"u/{user_id}/{transaction_id}/{uuid4().hex}_{safe_name}"
            self._validate_object_key(storage_key)
            self._ensure_minio_bucket(minio_client, minio_bucket)
            minio_client.put_object(
                minio_bucket,
                storage_key,
                BytesIO(content),
                length=size_bytes,
                content_type=validated_mime,
            )
        else:
            storage_key = f"{uuid4().hex}_{safe_name}"
            file_path = self._resolve_safe_path(storage_key)
            with open(file_path, "wb") as f:
                f.write(content)

        attachment = TransactionAttachment(
            transaction_id=transaction_id,
            storage_key=storage_key,
            file_name=safe_name,
            mime_type=validated_mime,
            size_bytes=size_bytes,
        )

        try:
            self.attachment_repo.create_attachment(attachment)
            self.attachment_repo.commit()
        except Exception:
            self.attachment_repo.rollback()
            if minio_client is not None:
                try:
                    minio_client.remove_object(minio_bucket, storage_key)
                except Exception:
                    logger.warning(
                        "Failed to roll back MinIO attachment object %s after DB error",
                        storage_key,
                    )
            elif file_path is not None and file_path.exists():
                file_path.unlink()
            raise

        self.attachment_repo.refresh(attachment)
        return attachment

    def get_attachment(
        self, user_id: UUID, transaction_id: UUID, attachment_id: UUID
    ) -> tuple[TransactionAttachment, Path]:
        tx = self.transaction_repo.get_by_id(transaction_id, user_id)
        if tx is None:
            raise AttachmentNotFoundError("Transaction not found")

        attachment = self.attachment_repo.get_by_id(attachment_id)
        if attachment is None or attachment.transaction_id != transaction_id:
            raise AttachmentNotFoundError("Attachment not found")

        file_path = self._resolve_safe_path(attachment.storage_key)
        if not file_path.exists():
            raise AttachmentNotFoundError("Attachment file not found on disk")

        return attachment, file_path

    def open_attachment_download(
        self, user_id: UUID, transaction_id: UUID, attachment_id: UUID
    ) -> tuple[TransactionAttachment, Path | None, Any | None]:
        minio_client = getattr(self, "minio_client", None)
        if minio_client is None:
            attachment, file_path = self.get_attachment(user_id, transaction_id, attachment_id)
            return attachment, file_path, None

        tx = self.transaction_repo.get_by_id(transaction_id, user_id)
        if tx is None:
            raise AttachmentNotFoundError("Transaction not found")

        attachment = self.attachment_repo.get_by_id(attachment_id)
        if attachment is None or attachment.transaction_id != transaction_id:
            raise AttachmentNotFoundError("Attachment not found")

        object_key = self._validate_object_key(attachment.storage_key)
        minio_bucket = getattr(self, "minio_bucket", None) or "attachments"
        try:
            stream_obj = minio_client.get_object(minio_bucket, object_key)
        except S3Error as exc:
            if exc.code in {"NoSuchKey", "NoSuchBucket", "NoSuchObject"}:
                raise AttachmentNotFoundError("Attachment file not found in object storage") from exc
            raise

        return attachment, None, stream_obj

    def list_attachments(
        self, user_id: UUID, transaction_id: UUID
    ) -> list[TransactionAttachment]:
        tx = self.transaction_repo.get_by_id(transaction_id, user_id)
        if tx is None:
            raise AttachmentNotFoundError("Transaction not found")

        return self.attachment_repo.list_by_transaction(transaction_id)

    def delete_attachment(
        self, user_id: UUID, transaction_id: UUID, attachment_id: UUID
    ) -> None:
        tx = self.transaction_repo.get_by_id(transaction_id, user_id)
        if tx is None:
            raise AttachmentNotFoundError("Transaction not found")

        attachment = self.attachment_repo.get_by_id(attachment_id)
        if attachment is None or attachment.transaction_id != transaction_id:
            raise AttachmentNotFoundError("Attachment not found")

        minio_client = getattr(self, "minio_client", None)
        if minio_client is not None:
            object_key = self._validate_object_key(attachment.storage_key)
            minio_bucket = getattr(self, "minio_bucket", None) or "attachments"
            self.attachment_repo.delete_attachment(attachment)
            self.attachment_repo.commit()
            try:
                minio_client.remove_object(minio_bucket, object_key)
            except S3Error as exc:
                if exc.code not in {"NoSuchKey", "NoSuchBucket"}:
                    logger.warning(
                        "Failed to remove attachment object %s from MinIO: %s",
                        object_key,
                        exc,
                    )
            return

        file_path = self._resolve_safe_path(attachment.storage_key)
        self.attachment_repo.delete_attachment(attachment)
        self.attachment_repo.commit()

        if file_path.exists():
            try:
                file_path.unlink()
            except OSError:
                pass
