import unittest
from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.rate_limit import rate_limiter
from app.main import app, create_app
from app.services.exchange_rate_service import _parse_vcb_rates


class ExchangeRateApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = Mock()
        rate_limiter.reset()
        self.previous_overrides = dict(app.dependency_overrides)
        app.dependency_overrides[get_db] = lambda: self.db
        fixed_user = SimpleNamespace(
            id=uuid4(),
            roles=[SimpleNamespace(code="user")],
        )
        app.dependency_overrides[get_current_user] = lambda: fixed_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.previous_overrides)

    def test_latest_returns_requested_rate(self) -> None:
        self.db.scalar.return_value = SimpleNamespace(
            id=uuid4(),
            base_currency="EUR",
            target_currency="VND",
            rate_date=date(2026, 10, 18),
            rate=Decimal("28679.93"),
            source="VCB",
            rate_type="transfer_buy",
            fetched_at=datetime(2026, 10, 18, 14, 0, tzinfo=timezone.utc),
        )

        response = self.client.get(
            "/api/v1/exchange-rates/latest",
            params={
                "base_currency": "eur",
                "target_currency": "vnd",
                "source": "vcb",
                "rate_type": "transfer_buy",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["base_currency"], "EUR")
        self.assertEqual(response.json()["rate"], "28679.93")

    def test_latest_returns_404_when_rate_is_missing(self) -> None:
        self.db.scalar.return_value = None

        response = self.client.get(
            "/api/v1/exchange-rates/latest",
            params={"base_currency": "EUR", "target_currency": "VND"},
        )

        self.assertEqual(response.status_code, 404)

    def test_latest_supports_inverse_vnd_to_foreign_and_cross_currency(self) -> None:
        usd_to_vnd = SimpleNamespace(
            id=uuid4(),
            base_currency="USD",
            target_currency="VND",
            rate_date=date(2026, 10, 18),
            rate=Decimal("25000.00"),
            source="VCB",
            rate_type="transfer_buy",
            fetched_at=datetime(2026, 10, 18, 14, 0, tzinfo=timezone.utc),
        )
        eur_to_vnd = SimpleNamespace(
            id=uuid4(),
            base_currency="EUR",
            target_currency="VND",
            rate_date=date(2026, 10, 18),
            rate=Decimal("27500.00"),
            source="VCB",
            rate_type="transfer_buy",
            fetched_at=datetime(2026, 10, 18, 14, 0, tzinfo=timezone.utc),
        )

        # 1. Inverse: VND -> USD (direct query -> None, inverse query -> usd_to_vnd)
        self.db.scalar.side_effect = [None, usd_to_vnd]
        inv_resp = self.client.get(
            "/api/v1/exchange-rates/latest",
            params={"base_currency": "VND", "target_currency": "USD"},
        )
        self.assertEqual(inv_resp.status_code, 200)
        self.assertEqual(inv_resp.json()["base_currency"], "VND")
        self.assertEqual(inv_resp.json()["target_currency"], "USD")
        self.assertEqual(Decimal(inv_resp.json()["rate"]), Decimal("0.00004000"))

        # 2. Cross-rate via VND: USD -> EUR (direct -> None, inverse -> None, USD->VND, EUR->VND)
        self.db.scalar.side_effect = [None, None, usd_to_vnd, eur_to_vnd]
        cross_resp = self.client.get(
            "/api/v1/exchange-rates/latest",
            params={"base_currency": "USD", "target_currency": "EUR"},
        )
        self.assertEqual(cross_resp.status_code, 200)
        self.assertEqual(cross_resp.json()["base_currency"], "USD")
        self.assertEqual(cross_resp.json()["target_currency"], "EUR")
        self.assertEqual(Decimal(cross_resp.json()["rate"]), Decimal("0.90909091"))

        # 3. Same currency: VND -> VND
        same_resp = self.client.get(
            "/api/v1/exchange-rates/latest",
            params={"base_currency": "VND", "target_currency": "VND"},
        )
        self.assertEqual(same_resp.status_code, 200)
        self.assertEqual(Decimal(same_resp.json()["rate"]), Decimal("1.00000000"))

    @patch("app.api.v1.exchange_rates.sync_vcb_exchange_rates", return_value=17)
    def test_sync_returns_insert_count(self, sync_rates: Mock) -> None:
        response = self.client.post("/api/v1/exchange-rates/sync")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["source"], "VCB")
        self.assertEqual(response.json()["inserted"], 17)
        sync_rates.assert_called_once_with()

    @patch(
        "app.api.v1.exchange_rates.sync_vcb_exchange_rates",
        side_effect=httpx.ConnectError("offline"),
    )
    def test_sync_returns_502_when_provider_is_unavailable(self, sync_rates: Mock) -> None:
        response = self.client.post("/api/v1/exchange-rates/sync")

        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()["detail"], "Could not retrieve valid exchange rates from VCB")
        sync_rates.assert_called_once_with()

    @patch("app.api.v1.exchange_rates.sync_vcb_exchange_rates", return_value=5)
    def test_sync_allows_regular_user_and_enforces_rate_limit(self, sync_rates: Mock) -> None:
        for _ in range(3):
            response = self.client.post("/api/v1/exchange-rates/sync")
            self.assertEqual(response.status_code, 200)

        limited = self.client.post("/api/v1/exchange-rates/sync")
        self.assertEqual(limited.status_code, 429)
        self.assertIn("Retry-After", limited.headers)
        self.assertEqual(sync_rates.call_count, 3)

    def test_parse_vcb_rates_blocks_xxe_and_parses_valid_xml(self) -> None:
        xxe_payload = (
            b'<?xml version="1.0"?>'
            b'<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>'
            b"<ExrateList><DateTime>10/18/2026 2:00:00 PM</DateTime></ExrateList>"
        )
        with self.assertRaises(ValueError):
            _parse_vcb_rates(xxe_payload)

        valid_payload = (
            b"<ExrateList>"
            b"<DateTime>10/18/2026 2:00:00 PM</DateTime>"
            b'<Exrate CurrencyCode="USD" Buy="25,000.00" Transfer="25,100.00" Sell="25,400.00" />'
            b"</ExrateList>"
        )
        source_time, rates = _parse_vcb_rates(valid_payload)
        self.assertEqual(source_time.year, 2026)
        self.assertEqual(rates["USD"]["transfer_buy"], Decimal("25100.00"))

    def test_swagger_and_openapi_disabled_when_debug_false(self) -> None:
        prod_app = create_app(debug=False)
        prod_client = TestClient(prod_app)
        self.assertEqual(prod_client.get("/docs").status_code, 404)
        self.assertEqual(prod_client.get("/redoc").status_code, 404)
        self.assertEqual(prod_client.get("/openapi.json").status_code, 404)


if __name__ == "__main__":
    unittest.main()