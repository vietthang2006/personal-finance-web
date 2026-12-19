from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.deps import get_current_user, get_notification_service
from app.main import create_app
from app.schemas.notification import (
    NotificationClearReadResponse,
    NotificationListResponse,
    NotificationMarkReadResponse,
    NotificationRead,
)
from app.services.notification_service import NotificationNotFoundError


class NotificationApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = create_app(debug=False)
        self.user_id = uuid4()
        self.user = SimpleNamespace(
            id=self.user_id,
            email="user@example.com",
            username="tester",
            default_currency="VND",
            timezone="Asia/Ho_Chi_Minh",
            roles=[],
        )
        self.mock_service = Mock()
        self.app.dependency_overrides[get_current_user] = lambda: self.user
        self.app.dependency_overrides[get_notification_service] = lambda: self.mock_service
        self.client = TestClient(self.app)

    def tearDown(self) -> None:
        self.app.dependency_overrides.clear()

    def test_list_notifications_sets_no_store_header(self) -> None:
        notif_id = uuid4()
        now = datetime.now(timezone.utc)
        self.mock_service.list_notifications.return_value = NotificationListResponse(
            items=[
                NotificationRead(
                    id=notif_id,
                    kind="budget_exceeded",
                    title="Vượt ngân sách",
                    body="Đã đạt 105%",
                    status="unread",
                    metadata={"budget_id": str(uuid4()), "percent_used": "105.00"},
                    created_at=now,
                    read_at=None,
                )
            ],
            total=1,
            unread_count=1,
            offset=0,
            limit=20,
            has_more=False,
        )

        res = self.client.get("/api/v1/notifications?status=unread&limit=20")

        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers.get("cache-control"), "no-store")
        body = res.json()
        self.assertEqual(body["unread_count"], 1)
        self.assertEqual(body["items"][0]["severity"], "danger")
        self.assertEqual(body["items"][0]["action_url"], "/budgets")
        self.assertEqual(body["items"][0]["metadata"]["percent_used"], "105.00")

    def test_removed_notification_endpoints_not_exposed(self) -> None:
        res_unread = self.client.get("/api/v1/notifications/unread-count")
        self.assertIn(res_unread.status_code, (404, 405))

        res_single = self.client.patch(f"/api/v1/notifications/{uuid4()}/read")
        self.assertEqual(res_single.status_code, 404)

    def test_mark_batch_by_ids_and_delete_endpoints(self) -> None:
        notif_id = uuid4()
        self.mock_service.mark_batch_as_read.return_value = NotificationMarkReadResponse(
            updated_count=1,
            unread_count=2,
        )
        res_single_batch = self.client.post(
            "/api/v1/notifications/read-all",
            json={"notification_ids": [str(notif_id)]},
        )
        self.assertEqual(res_single_batch.status_code, 200)
        self.assertEqual(res_single_batch.json(), {"updated_count": 1, "unread_count": 2})

        self.mock_service.mark_batch_as_read.return_value = NotificationMarkReadResponse(
            updated_count=3,
            unread_count=0,
        )
        res = self.client.post("/api/v1/notifications/read-all")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"updated_count": 3, "unread_count": 0})

        del_res = self.client.delete(f"/api/v1/notifications/{uuid4()}")
        self.assertEqual(del_res.status_code, 204)

        self.mock_service.clear_read_notifications.return_value = NotificationClearReadResponse(
            deleted_count=2
        )
        clear_res = self.client.delete("/api/v1/notifications")
        self.assertEqual(clear_res.status_code, 200)
        self.assertEqual(clear_res.json(), {"deleted_count": 2})


if __name__ == "__main__":
    unittest.main()
