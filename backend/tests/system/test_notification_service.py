from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
from uuid import uuid4

from app.models.system import Notification
from app.schemas.budget import BudgetCategoryUpdate
from app.schemas.notification import NotificationMarkReadRequest, NotificationRead
from app.services.budget_service import BudgetService
from app.services.notification_service import (
    NotificationNotFoundError,
    NotificationService,
)


class InMemoryNotificationRepo:
    """Lightweight in-memory NotificationRepository double for service behavior tests."""

    def __init__(self) -> None:
        self.rows: dict[tuple[object, str], Notification] = {}

    def create(self, notif: Notification) -> Notification:
        if notif.id is None:
            notif.id = uuid4()
        if notif.created_at is None:
            notif.created_at = datetime.now(timezone.utc)
        self.rows[(notif.user_id, notif.idempotency_key)] = notif
        return notif

    def create_idempotent(
        self, notif: Notification, *, reopen_if_exists: bool = False
    ) -> tuple[Notification, bool]:
        key = (notif.user_id, notif.idempotency_key)
        existing = self.rows.get(key)
        if existing is not None:
            if reopen_if_exists:
                existing.title = notif.title
                existing.body = notif.body
                existing.meta = notif.meta
                existing.status = "unread"
                existing.read_at = None
                existing.created_at = datetime.now(timezone.utc)
            return existing, False
        return self.create(notif), True

    def get_by_id(self, notification_id, user_id):
        for n in self.rows.values():
            if n.id == notification_id and n.user_id == user_id:
                return n
        return None

    def get_by_idempotency_key(self, user_id, idempotency_key):
        return self.rows.get((user_id, idempotency_key))

    def list_by_user(self, user_id, status=None, kind=None, offset=0, limit=50):
        matched = [
            n
            for n in self.rows.values()
            if n.user_id == user_id
            and (status is None or n.status == status)
            and (kind is None or n.kind == kind)
        ]
        matched.sort(key=lambda x: x.created_at, reverse=True)
        return matched[offset : offset + limit]

    def count_by_user(self, user_id, status=None, kind=None):
        return len(self.list_by_user(user_id, status=status, kind=kind, offset=0, limit=1000))

    def count_unread(self, user_id):
        return self.count_by_user(user_id, status="unread")

    def mark_as_read(self, notification_id, user_id):
        n = self.get_by_id(notification_id, user_id)
        if n and n.status != "read":
            n.status = "read"
            n.read_at = datetime.now(timezone.utc)
        return n

    def mark_many_as_read(self, user_id, *, notification_ids=None, kind=None):
        count = 0
        for n in self.rows.values():
            if n.user_id != user_id or n.status != "unread":
                continue
            if notification_ids and n.id not in notification_ids:
                continue
            if kind is not None and n.kind != kind:
                continue
            n.status = "read"
            n.read_at = datetime.now(timezone.utc)
            count += 1
        return count

    def delete_by_id(self, notification_id, user_id):
        for k, n in list(self.rows.items()):
            if n.id == notification_id and n.user_id == user_id:
                del self.rows[k]
                return True
        return False

    def delete_read_by_user(self, user_id):
        count = 0
        for k, n in list(self.rows.items()):
            if n.user_id == user_id and n.status == "read":
                del self.rows[k]
                count += 1
        return count


class NotificationServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.user_id = uuid4()
        self.user = SimpleNamespace(
            id=self.user_id,
            timezone="Asia/Ho_Chi_Minh",
            default_currency="VND",
        )
        self.db = Mock()
        self.notif_repo = InMemoryNotificationRepo()
        self.account_repo = Mock()
        self.account_repo.list_by_user.return_value = []
        self.service = NotificationService(
            db=self.db,
            notification_repo=self.notif_repo,
            account_repo=self.account_repo,
        )

    def test_sync_credit_card_reminders_emits_3d_and_1d_and_deduplicates(self) -> None:
        card_due_3d = SimpleNamespace(
            id=uuid4(),
            name="VCB Visa",
            kind="credit_card",
            currency_code="VND",
            current_balance=Decimal("-4000000.00"),
            due_day=18,
            is_archived=False,
        )
        card_due_1d = SimpleNamespace(
            id=uuid4(),
            name="VIB Cashback",
            kind="credit_card",
            currency_code="VND",
            current_balance=Decimal("-2500000.00"),
            due_day=16,
            is_archived=False,
        )
        card_no_debt = SimpleNamespace(
            id=uuid4(),
            name="Zero Debt Card",
            kind="credit_card",
            currency_code="VND",
            current_balance=Decimal("0.00"),
            due_day=16,
            is_archived=False,
        )
        card_far = SimpleNamespace(
            id=uuid4(),
            name="Far Card",
            kind="credit_card",
            currency_code="VND",
            current_balance=Decimal("-1000000.00"),
            due_day=28,
            is_archived=False,
        )
        self.account_repo.list_by_user.return_value = [
            card_due_3d,
            card_due_1d,
            card_no_debt,
            card_far,
        ]

        # First sync on 2026-12-15 -> creates 2 reminders (3d and 1d)
        created_first = self.service.sync_credit_card_reminders(self.user, as_of=date(2026, 12, 15))
        self.assertEqual(created_first, 2)
        self.db.commit.assert_called_once()

        # Second sync on same day -> 0 duplicates created
        created_second = self.service.sync_credit_card_reminders(self.user, as_of=date(2026, 12, 15))
        self.assertEqual(created_second, 0)

        listing = self.service.list_notifications(self.user, sync_reminders=False)
        self.assertEqual(listing.total, 2)
        self.assertEqual(listing.unread_count, 2)

        by_card = {item.metadata["account_name"]: item for item in listing.items}
        self.assertEqual(by_card["VCB Visa"].severity, "warning")
        self.assertEqual(by_card["VCB Visa"].action_url, "/transactions?tab=transfers")
        self.assertEqual(by_card["VIB Cashback"].severity, "danger")
        self.assertEqual(by_card["VIB Cashback"].metadata["days_until_due"], 1)

    def test_mark_read_and_cross_user_isolation(self) -> None:
        saved, created = self.service.emit(
            self.user_id,
            kind="goal_achieved",
            title="Hoàn thành mục tiêu",
            body="Đã đạt 100%",
            idempotency_key="goal_achieved:test-1",
            metadata={"goal_id": "test-1"},
        )
        self.assertTrue(created)

        # Different user cannot mark or delete this notification
        other_user_id = uuid4()
        with self.assertRaises(NotificationNotFoundError):
            self.service.mark_as_read(other_user_id, saved.id)
        with self.assertRaises(NotificationNotFoundError):
            self.service.delete_notification(other_user_id, saved.id)

        # Owner marks as read
        read_dto = self.service.mark_as_read(self.user_id, saved.id)
        self.assertEqual(read_dto.status, "read")
        self.assertEqual(read_dto.severity, "success")
        self.assertEqual(read_dto.action_url, "/goals")
        self.assertEqual(self.service.get_unread_count(self.user, sync_reminders=False), 0)

        # Clear read notifications
        clear_res = self.service.clear_read_notifications(self.user_id)
        self.assertEqual(clear_res.deleted_count, 1)

    def test_mark_batch_as_read_by_kind(self) -> None:
        self.service.emit(
            self.user_id,
            kind="budget_warning",
            title="Warn 1",
            body="Body 1",
            idempotency_key="b1",
        )
        self.service.emit(
            self.user_id,
            kind="import_confirmed",
            title="Import 1",
            body="Body 2",
            idempotency_key="i1",
        )

        res = self.service.mark_batch_as_read(
            self.user_id,
            NotificationMarkReadRequest(kind="budget_warning"),
        )
        self.assertEqual(res.updated_count, 1)
        self.assertEqual(res.unread_count, 1)

    def test_budget_update_warn_percent_triggers_and_reopens_notification(self) -> None:
        """Verifies lowering warn_percent triggers alert immediately and rearm->retrigger reopens read notification."""
        budget_id = uuid4()
        bc_id = uuid4()
        bc = SimpleNamespace(
            id=bc_id,
            budget_id=budget_id,
            category_id=10,
            limit_amount=Decimal("1000000.00"),
            warn_percent=80,
            category=SimpleNamespace(name="Ăn uống"),
        )
        budget = SimpleNamespace(
            id=budget_id,
            user_id=self.user_id,
            name="Ngân sách T12",
            status="active",
            start_date=date(2026, 12, 1),
            end_date=date(2026, 12, 31),
            total_limit=Decimal("5000000.00"),
            categories=[bc],
        )

        budget_repo = Mock()
        budget_repo.get_budget.return_value = budget
        budget_repo.get_budget_category_by_category_id.return_value = bc
        budget_repo.get_spent_amount_by_category.return_value = Decimal("750000.00")  # 75%
        budget_repo.get_alert_event.return_value = None

        budget_service = BudgetService(
            db=self.db,
            budget_repo=budget_repo,
            category_repo=Mock(),
            notification_repo=self.notif_repo,
            audit_repo=Mock(),
            notification_service=self.service,
        )

        # User lowers warn_percent from 80% -> 70% while already at 75% spent
        budget_service.update_category_limit(
            self.user_id,
            budget_id,
            10,
            BudgetCategoryUpdate(warn_percent=70),
        )

        listing = self.service.list_notifications(self.user, sync_reminders=False)
        self.assertEqual(listing.total, 1)
        self.assertEqual(listing.unread_count, 1)
        first_notif = listing.items[0]
        self.assertEqual(first_notif.kind, "budget_warning")
        self.assertEqual(first_notif.metadata["warn_percent"], 70)

        # User marks that notification as read
        self.service.mark_as_read(self.user_id, first_notif.id)
        self.assertEqual(self.service.get_unread_count(self.user, sync_reminders=False), 0)

        # Later spending increases to 85% after an earlier rearm deleted the alert event
        budget_repo.get_spent_amount_by_category.return_value = Decimal("850000.00")
        budget_repo.get_alert_event.return_value = None
        budget_service.update_category_limit(
            self.user_id,
            budget_id,
            10,
            BudgetCategoryUpdate(warn_percent=75),
        )

        # Existing notification must be reopened to unread with refreshed percentage
        reopened = self.service.list_notifications(self.user, sync_reminders=False)
        self.assertEqual(reopened.total, 1)
        self.assertEqual(reopened.unread_count, 1)
        self.assertEqual(reopened.items[0].status, "unread")
        self.assertEqual(reopened.items[0].metadata["percent_used"], "85.00")


if __name__ == "__main__":
    unittest.main()
