import os
from pathlib import Path
import re
from uuid import UUID, uuid4

from sqlalchemy.orm import Session

from app.models.transaction import TransactionAttachment
from app.repositories import AttachmentRepository, TransactionRepository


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
        self.storage_dir = Path(storage_dir)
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
            if file_path.exists():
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

        file_path = self._resolve_safe_path(attachment.storage_key)
        self.attachment_repo.delete_attachment(attachment)
        self.attachment_repo.commit()

        if file_path.exists():
            try:
                file_path.unlink()
            except OSError:
                pass
