from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.deps import get_current_user, get_dashboard_service
from app.main import create_app
from app.schemas.dashboard import (
    DashboardAccountsSummaryRead,
    DashboardAssetAllocationRead,
    DashboardBreakdownResponse,
    DashboardCashflowComparisonRead,
    DashboardCashflowSummaryRead,
    DashboardCurrentBudgetRead,
    DashboardExpenseBreakdownRead,
    DashboardFxWarningsRead,
    DashboardGoalsSummaryRead,
    DashboardOverviewResponse,
    DashboardPacingRead,
    DashboardPendingImportsRead,
    DashboardPeriodRead,
    DashboardTrendsResponse,
)
from app.services.dashboard_service import DashboardValidationError


class DashboardApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = create_app(debug=False)
        self.user = SimpleNamespace(
            id=uuid4(),
            email="user@example.com",
            username="tester",
            default_currency="VND",
            timezone="Asia/Ho_Chi_Minh",
            roles=[],
        )
        self.mock_service = Mock()
        self.app.dependency_overrides[get_current_user] = lambda: self.user
        self.app.dependency_overrides[get_dashboard_service] = lambda: self.mock_service
        self.client = TestClient(self.app)

    def tearDown(self) -> None:
        self.app.dependency_overrides.clear()

    def test_dashboard_overview_success_and_no_store_header(self) -> None:
        now = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)
        self.mock_service.get_overview.return_value = DashboardOverviewResponse(
            currency="VND",
            generated_at=now,
            period=DashboardPeriodRead(
                month="2026-12",
                start_date=date(2026, 12, 1),
                end_date=date(2026, 12, 15),
                prev_start_date=date(2026, 11, 1),
                prev_end_date=date(2026, 11, 15),
                days_elapsed=15,
                days_in_month=31,
                days_remaining=16,
                is_current_month=True,
            ),
            accounts_summary=DashboardAccountsSummaryRead(
                active_account_count=2,
                total_assets_base=Decimal("10000000"),
                total_liabilities_base=Decimal("0"),
                net_worth_base=Decimal("10000000"),
                liquid_cash_base=Decimal("10000000"),
            ),
            cashflow_summary=DashboardCashflowSummaryRead(
                income_base=Decimal("15000000"),
                expense_base=Decimal("5000000"),
                net_base=Decimal("10000000"),
                net_status="surplus",
                savings_rate_percent=66.67,
                comparison=DashboardCashflowComparisonRead(
                    prev_income_base=Decimal("15000000"),
                    prev_expense_base=Decimal("5000000"),
                    income_change_percent=0.0,
                    expense_change_percent=0.0,
                ),
                pacing=DashboardPacingRead(
                    time_elapsed_percent=48.4,
                    budget_used_percent=None,
                    true_free_cash_base=Decimal("10000000"),
                    daily_safe_to_spend_base=Decimal("625000"),
                ),
                fx_warnings=DashboardFxWarningsRead(),
            ),
            daily_cashflow=[],
            expense_breakdown=DashboardExpenseBreakdownRead(total_base=Decimal("5000000"), items=[]),
            asset_allocation=DashboardAssetAllocationRead(total_base=Decimal("10000000"), items=[]),
            recent_activity=[],
            current_budget=DashboardCurrentBudgetRead(),
            goals_summary=DashboardGoalsSummaryRead(),
            upcoming_credit_cards=[],
            pending_imports=DashboardPendingImportsRead(),
            unread_notifications_count=1,
        )

        res = self.client.get("/api/v1/dashboard/overview?month=2026-12&recent_limit=5")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers.get("cache-control"), "no-store")
        self.assertEqual(res.json()["currency"], "VND")
        self.assertEqual(res.json()["unread_notifications_count"], 1)

    def test_dashboard_overview_rejects_invalid_month_format(self) -> None:
        res = self.client.get("/api/v1/dashboard/overview?month=2026-13")
        self.assertEqual(res.status_code, 422)

    def test_dashboard_trends_and_breakdown_endpoints(self) -> None:
        self.mock_service.get_trends.return_value = DashboardTrendsResponse(
            currency="VND",
            months=6,
            monthly_cashflow=[],
            net_worth_history=[],
            fx_warnings=DashboardFxWarningsRead(),
        )
        trends_res = self.client.get("/api/v1/dashboard/trends?months=6")
        self.assertEqual(trends_res.status_code, 200)

        bad_trends = self.client.get("/api/v1/dashboard/trends?months=1")
        self.assertEqual(bad_trends.status_code, 422)

        self.mock_service.get_breakdown.return_value = DashboardBreakdownResponse(
            currency="VND",
            kind="expense",
            from_date=date(2026, 12, 1),
            to_date=date(2026, 12, 15),
            prev_from_date=date(2026, 11, 16),
            prev_to_date=date(2026, 11, 30),
            total_base=Decimal("0"),
            prev_total_base=Decimal("0"),
            change_percent=None,
            by_category=[],
            by_tag=[],
            top_merchants=[],
            fx_warnings=DashboardFxWarningsRead(),
        )
        bd_res = self.client.get(
            "/api/v1/dashboard/breakdown?from_date=2026-12-01&to_date=2026-12-15&kind=expense"
        )
        self.assertEqual(bd_res.status_code, 200)

        self.mock_service.get_breakdown.side_effect = DashboardValidationError(
            "to_date must not be before from_date"
        )
        bd_err = self.client.get(
            "/api/v1/dashboard/breakdown?from_date=2026-12-15&to_date=2026-12-01"
        )
        self.assertEqual(bd_err.status_code, 422)
        self.assertEqual(bd_err.json()["error_code"], "DASHBOARD_INVALID_PERIOD")


if __name__ == "__main__":
    unittest.main()
