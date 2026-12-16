from datetime import datetime, timezone
import unittest
from unittest.mock import Mock
from uuid import uuid4

from app.models.system import Notification
from app.repositories import NotificationRepository


class NotificationRepositoryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = Mock()
        self.db.bind = None  # Triggers dialect-agnostic fallback path cleanly on mocked session
        self.user_id = uuid4()
        self.repo = NotificationRepository(self.db)

    def test_create_idempotent_inserts_when_absent(self) -> None:
        self.db.scalar.return_value = None
        notif = Notification(
            id=uuid4(),
            user_id=self.user_id,
            kind="goal_achieved",
            title="Hoàn thành",
            body="Đạt mục tiêu",
            status="unread",
            idempotency_key="goal_achieved:123",
            meta={"goal_id": "123"},
        )

        saved, created = self.repo.create_idempotent(notif)

        self.assertTrue(created)
        self.assertIs(saved, notif)
        self.db.add.assert_called_once_with(notif)
        self.db.flush.assert_called_once()

    def test_create_idempotent_returns_existing_without_reopen(self) -> None:
        existing = Notification(
            id=uuid4(),
            user_id=self.user_id,
            kind="goal_achieved",
            title="Old title",
            body="Old body",
            status="read",
            read_at=datetime.now(timezone.utc),
            idempotency_key="goal_achieved:123",
            meta={"goal_id": "123"},
        )
        self.db.scalar.return_value = existing

        incoming = Notification(
            id=uuid4(),
            user_id=self.user_id,
            kind="goal_achieved",
            title="New title",
            body="New body",
            status="unread",
            idempotency_key="goal_achieved:123",
            meta={"goal_id": "123"},
        )
        saved, created = self.repo.create_idempotent(incoming, reopen_if_exists=False)

        self.assertFalse(created)
        self.assertIs(saved, existing)
        self.assertEqual(saved.status, "read")
        self.assertEqual(saved.title, "Old title")
        self.db.add.assert_not_called()

    def test_create_idempotent_reopens_existing_when_requested(self) -> None:
        existing = Notification(
            id=uuid4(),
            user_id=self.user_id,
            kind="budget_warning",
            title="Old warning",
            body="80%",
            status="read",
            read_at=datetime.now(timezone.utc),
            idempotency_key="budget_abc_warning",
            meta={"percent_used": "80.00"},
        )
        self.db.scalar.return_value = existing

        incoming = Notification(
            id=uuid4(),
            user_id=self.user_id,
            kind="budget_warning",
            title="Refreshed warning",
            body="85%",
            status="unread",
            idempotency_key="budget_abc_warning",
            meta={"percent_used": "85.00"},
        )
        saved, created = self.repo.create_idempotent(incoming, reopen_if_exists=True)

        self.assertFalse(created)
        self.assertIs(saved, existing)
        self.assertEqual(saved.status, "unread")
        self.assertIsNone(saved.read_at)
        self.assertEqual(saved.title, "Refreshed warning")
        self.assertEqual(saved.body, "85%")
        self.assertEqual(saved.meta, {"percent_used": "85.00"})
        self.db.flush.assert_called_once()

    def test_mark_as_read_is_idempotent_when_already_read(self) -> None:
        read_time = datetime(2026, 12, 10, 8, 0, tzinfo=timezone.utc)
        existing = Notification(
            id=uuid4(),
            user_id=self.user_id,
            kind="import_confirmed",
            title="Done",
            body="Done",
            status="read",
            read_at=read_time,
            idempotency_key="import_confirmed:1",
        )
        self.db.scalar.return_value = existing

        result = self.repo.mark_as_read(existing.id, self.user_id)

        self.assertIs(result, existing)
        self.assertEqual(result.read_at, read_time)
        self.db.flush.assert_not_called()

    def test_count_unread_and_batch_operations(self) -> None:
        self.db.scalar.return_value = 4
        self.assertEqual(self.repo.count_unread(self.user_id), 4)

        exec_result = Mock(rowcount=3)
        self.db.execute.return_value = exec_result
        updated = self.repo.mark_many_as_read(self.user_id, kind="budget_warning")
        self.assertEqual(updated, 3)

        deleted_read = self.repo.delete_read_by_user(self.user_id)
        self.assertEqual(deleted_read, 3)

    def test_delete_by_id_handles_missing_record(self) -> None:
        self.db.scalar.return_value = None
        self.assertFalse(self.repo.delete_by_id(uuid4(), self.user_id))
        self.db.delete.assert_not_called()


if __name__ == "__main__":
    unittest.main()
