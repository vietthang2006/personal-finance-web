from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

from fastapi.testclient import TestClient
from minio.error import S3Error
import pytest

from app.api.deps import get_attachment_service, get_current_user
from app.main import create_app
from app.services.attachment_service import (
    AttachmentNotFoundError,
    AttachmentService,
    AttachmentValidationError,
)


def test_attachment_service_uploads_downloads_and_deletes_via_minio_client(tmp_path) -> None:
    user_id = uuid4()
    tx_id = uuid4()
    att_id = uuid4()
    fake_minio = Mock()
    fake_minio.bucket_exists.return_value = True

    stored_bytes = b"%PDF-1.4\nminio receipt"
    fake_obj = Mock()
    fake_obj.stream.return_value = iter([stored_bytes])
    fake_minio.get_object.return_value = fake_obj

    tx_repo = Mock()
    tx_repo.get_by_id.return_value = SimpleNamespace(id=tx_id, user_id=user_id)
    att_repo = Mock()
    att_repo.db = Mock()
    att_repo.list_by_transaction.return_value = []

    service = AttachmentService(
        db=att_repo.db,
        attachment_repo=att_repo,
        transaction_repo=tx_repo,
        storage_dir=tmp_path,
        minio_client=fake_minio,
        minio_bucket="attachments",
    )

    created = service.upload_attachment(
        user_id=user_id,
        transaction_id=tx_id,
        file_name="invoice.pdf",
        mime_type="application/pdf",
        content=stored_bytes,
    )
    assert created.storage_key.startswith(f"u/{user_id}/{tx_id}/")
    fake_minio.put_object.assert_called_once()

    att_repo.get_by_id.return_value = SimpleNamespace(
        id=att_id,
        transaction_id=tx_id,
        storage_key=created.storage_key,
        file_name="invoice.pdf",
        mime_type="application/pdf",
    )
    att, path_or_none, stream_obj = service.open_attachment_download(user_id, tx_id, att_id)
    assert path_or_none is None
    assert stream_obj is fake_obj
    assert att.file_name == "invoice.pdf"

    service.delete_attachment(user_id, tx_id, att_id)
    fake_minio.remove_object.assert_called_once_with("attachments", created.storage_key)


def test_attachment_service_minio_creates_bucket_and_rolls_back_on_db_error(tmp_path) -> None:
    user_id = uuid4()
    tx_id = uuid4()
    fake_minio = Mock()
    fake_minio.bucket_exists.return_value = False

    tx_repo = Mock()
    tx_repo.get_by_id.return_value = SimpleNamespace(id=tx_id, user_id=user_id)
    att_repo = Mock()
    att_repo.db = Mock()
    att_repo.list_by_transaction.return_value = []
    att_repo.commit.side_effect = RuntimeError("db commit failed")

    service = AttachmentService(
        db=att_repo.db,
        attachment_repo=att_repo,
        transaction_repo=tx_repo,
        storage_dir=tmp_path,
        minio_client=fake_minio,
        minio_bucket="attachments",
    )

    with pytest.raises(RuntimeError, match="db commit failed"):
        service.upload_attachment(
            user_id=user_id,
            transaction_id=tx_id,
            file_name="invoice.pdf",
            mime_type="application/pdf",
            content=b"%PDF-1.4\nrollback test",
        )

    fake_minio.make_bucket.assert_called_once_with("attachments")
    att_repo.rollback.assert_called_once()
    fake_minio.remove_object.assert_called_once()


@pytest.mark.parametrize("bad_key", ["../../etc/passwd", "/leading/slash.pdf", "win\\slash.pdf", ""])
def test_attachment_service_minio_rejects_traversal_key(tmp_path, bad_key: str) -> None:
    user_id = uuid4()
    tx_id = uuid4()
    att_id = uuid4()
    fake_minio = Mock()
    tx_repo = Mock()
    tx_repo.get_by_id.return_value = SimpleNamespace(id=tx_id, user_id=user_id)
    att_repo = Mock()
    att_repo.db = Mock()
    att_repo.get_by_id.return_value = SimpleNamespace(
        id=att_id, transaction_id=tx_id, storage_key=bad_key
    )

    service = AttachmentService(
        db=att_repo.db,
        attachment_repo=att_repo,
        transaction_repo=tx_repo,
        storage_dir=tmp_path,
        minio_client=fake_minio,
        minio_bucket="attachments",
    )
    with pytest.raises(AttachmentValidationError):
        service.open_attachment_download(user_id, tx_id, att_id)


def test_attachment_service_minio_maps_no_such_key_to_not_found(tmp_path) -> None:
    user_id = uuid4()
    tx_id = uuid4()
    att_id = uuid4()
    fake_minio = Mock()
    fake_minio.get_object.side_effect = S3Error(
        code="NoSuchKey",
        message="The specified key does not exist.",
        resource="/attachments/missing",
        request_id="req-1",
        host_id="host-1",
        response=Mock(status=404),
    )

    tx_repo = Mock()
    tx_repo.get_by_id.return_value = SimpleNamespace(id=tx_id, user_id=user_id)
    att_repo = Mock()
    att_repo.db = Mock()
    att_repo.get_by_id.return_value = SimpleNamespace(
        id=att_id,
        transaction_id=tx_id,
        storage_key=f"u/{user_id}/{tx_id}/missing.pdf",
        file_name="missing.pdf",
        mime_type="application/pdf",
    )

    service = AttachmentService(
        db=att_repo.db,
        attachment_repo=att_repo,
        transaction_repo=tx_repo,
        storage_dir=tmp_path,
        minio_client=fake_minio,
        minio_bucket="attachments",
    )
    with pytest.raises(AttachmentNotFoundError):
        service.open_attachment_download(user_id, tx_id, att_id)


def test_download_endpoint_streams_minio_object_and_releases_connection() -> None:
    user_id = uuid4()
    tx_id = uuid4()
    att_id = uuid4()
    payload = b"%PDF-1.4\nstreamed content"

    fake_obj = Mock()
    fake_obj.stream.return_value = iter([b"%PDF-1.4\n", b"streamed content"])
    fake_att = SimpleNamespace(
        id=att_id,
        transaction_id=tx_id,
        file_name="invoice.pdf",
        mime_type="application/pdf",
    )
    fake_service = Mock()
    fake_service.open_attachment_download.return_value = (fake_att, None, fake_obj)

    app = create_app(debug=False)
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=user_id)
    app.dependency_overrides[get_attachment_service] = lambda: fake_service

    client = TestClient(app)
    resp = client.get(f"/api/v1/transactions/{tx_id}/attachments/{att_id}/download")

    assert resp.status_code == 200
    assert resp.content == payload
    assert resp.headers["content-type"].startswith("application/pdf")
    assert 'attachment; filename="invoice.pdf"' in resp.headers["content-disposition"]
    fake_obj.close.assert_called_once()
    fake_obj.release_conn.assert_called_once()
