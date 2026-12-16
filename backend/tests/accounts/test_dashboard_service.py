from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
from uuid import uuid4

from app.core.datetime_utils import (
    compute_next_cycle_date,
    get_month_bounds,
    list_recent_month_windows,
)
from app.schemas.budget import BudgetProgressRead
from app.services.dashboard_service import DashboardService, DashboardValidationError


class DateTimeUtilsTests(unittest.TestCase):
    def test_month_bounds_mtd_clamps_february_end_day(self) -> None:
        # 2026-03-31 vs February 2026 (28 days)
        bounds = get_month_bounds(today=date(2026, 3, 31))
        self.assertEqual(bounds.month_str, "2026-03")
        self.assertEqual(bounds.start_date, date(2026, 3, 1))
        self.assertEqual(bounds.end_date, date(2026, 3, 31))
        self.assertEqual(bounds.prev_start_date, date(2026, 2, 1))
        self.assertEqual(bounds.prev_end_date, date(2026, 2, 28))
        self.assertEqual(bounds.days_remaining, 1)
        self.assertTrue(bounds.is_current_month)

    def test_month_bounds_past_month_uses_full_month(self) -> None:
        bounds = get_month_bounds(today=date(2026, 12, 15), month_str="2026-10")
        self.assertEqual(bounds.start_date, date(2026, 10, 1))
        self.assertEqual(bounds.end_date, date(2026, 10, 31))
        self.assertEqual(bounds.prev_start_date, date(2026, 9, 1))
        self.assertEqual(bounds.prev_end_date, date(2026, 9, 30))
        self.assertEqual(bounds.days_remaining, 0)
        self.assertFalse(bounds.is_current_month)

    def test_month_bounds_rejects_future_month(self) -> None:
        with self.assertRaises(ValueError):
            get_month_bounds(today=date(2026, 12, 15), month_str="2027-01")

    def test_compute_next_cycle_date_rolls_across_year_boundary(self) -> None:
        self.assertEqual(compute_next_cycle_date(date(2026, 12, 15), 25), date(2026, 12, 25))
        self.assertEqual(compute_next_cycle_date(date(2026, 12, 26), 10), date(2027, 1, 10))

    def test_list_recent_month_windows(self) -> None:
        windows = list_recent_month_windows(date(2026, 3, 15), months=3)
        self.assertEqual(
            windows,
            [
                ("2026-01", date(2026, 1, 1), date(2026, 1, 31)),
                ("2026-02", date(2026, 2, 1), date(2026, 2, 28)),
                ("2026-03", date(2026, 3, 1), date(2026, 3, 15)),
            ],
        )


class DashboardServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.user_id = uuid4()
        self.user = SimpleNamespace(
            id=self.user_id,
            default_currency="VND",
            timezone="Asia/Ho_Chi_Minh",
        )
        self.db = Mock()
        self.dashboard_repo = Mock()
        self.account_repo = Mock()
        self.currency_repo = Mock()
        self.budget_repo = Mock()
        self.goal_repo = Mock()
        self.notification_repo = Mock()
        self.budget_service = Mock()

        self.currency_repo.get_by_code.return_value = SimpleNamespace(code="VND", decimal_places=0)
        self.currency_repo.get_exchange_rate.side_effect = self._mock_fx_rate

        self.service = DashboardService(
            db=self.db,
            dashboard_repo=self.dashboard_repo,
            account_repo=self.account_repo,
            currency_repo=self.currency_repo,
            budget_repo=self.budget_repo,
            goal_repo=self.goal_repo,
            notification_repo=self.notification_repo,
            budget_service=self.budget_service,
        )

    @staticmethod
    def _mock_fx_rate(base: str, target: str, preferred_type: str = "transfer_buy"):
        if base == "USD" and target == "VND":
            return Decimal("25000")
        return None

    def test_get_overview_multi_currency_missing_fx_top5_and_read_only(self) -> None:
        bank_id = uuid4()
        usd_id = uuid4()
        jpy_id = uuid4()
        card_id = uuid4()
        budget_id = uuid4()
        now = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)

        self.account_repo.list_by_user.return_value = [
            SimpleNamespace(
                id=bank_id,
                name="VCB VND",
                kind="bank",
                currency_code="VND",
                current_balance=Decimal("10000000.00"),
                credit_limit=None,
                billing_day=None,
                due_day=None,
                is_archived=False,
            ),
            SimpleNamespace(
                id=usd_id,
                name="USD Savings",
                kind="savings",
                currency_code="USD",
                current_balance=Decimal("200.00"),  # 5,000,000 VND
                credit_limit=None,
                billing_day=None,
                due_day=None,
                is_archived=False,
            ),
            SimpleNamespace(
                id=jpy_id,
                name="JPY Wallet",
                kind="cash",
                currency_code="JPY",  # Missing FX rate
                current_balance=Decimal("10000.00"),
                credit_limit=None,
                billing_day=None,
                due_day=None,
                is_archived=False,
            ),
            SimpleNamespace(
                id=card_id,
                name="VCB Visa",
                kind="credit_card",
                currency_code="VND",
                current_balance=Decimal("-2000000.00"),
                credit_limit=Decimal("20000000.00"),
                billing_day=10,
                due_day=20,
                is_archived=False,
            ),
        ]

        # Daily rows: includes VND, USD (converted), and JPY (excluded with warning)
        self.dashboard_repo.get_daily_cashflow_grouped.return_value = [
            {
                "tx_date": date(2026, 12, 1),
                "currency_code": "VND",
                "kind": "income",
                "total_amount": Decimal("20000000.00"),
                "tx_count": 1,
            },
            {
                "tx_date": date(2026, 12, 5),
                "currency_code": "USD",
                "kind": "expense",
                "total_amount": Decimal("100.00"),  # 2,500,000 VND
                "tx_count": 2,
            },
            {
                "tx_date": date(2026, 12, 10),
                "currency_code": "JPY",
                "kind": "expense",
                "total_amount": Decimal("5000.00"),  # Excluded
                "tx_count": 3,
            },
        ]
        self.dashboard_repo.get_cashflow_totals_by_currency.return_value = [
            {
                "currency_code": "VND",
                "kind": "income",
                "total_amount": Decimal("16000000.00"),
                "tx_count": 1,
            },
            {
                "currency_code": "VND",
                "kind": "expense",
                "total_amount": Decimal("2000000.00"),
                "tx_count": 4,
            },
        ]

        # 7 categories -> must group into Top 5 + "__other__"
        self.dashboard_repo.get_category_breakdown_grouped.side_effect = [
            [
                {
                    "category_id": idx,
                    "category_name": f"Cat {idx}",
                    "category_icon": None,
                    "source": "manual",
                    "currency_code": "VND",
                    "total_amount": Decimal(str(idx * 100000)),
                    "tx_count": 1,
                }
                for idx in range(1, 8)
            ],
            [],
        ]

        # Recent activity merge: 1 tx on Dec 14, 1 transfer on Dec 15
        self.dashboard_repo.get_recent_transactions_with_meta.return_value = [
            {
                "id": uuid4(),
                "kind": "expense",
                "transaction_date": date(2026, 12, 14),
                "created_at": datetime(2026, 12, 14, 10, 0, tzinfo=timezone.utc),
                "amount": Decimal("50000.00"),
                "account_id": bank_id,
                "account_name": "VCB VND",
                "currency_code": "VND",
                "category_id": 1,
                "category_name": "Ăn uống",
                "merchant": "Phở 24",
                "description": "Ăn sáng",
                "source": "manual",
            }
        ]
        self.dashboard_repo.get_recent_transfers_with_meta.return_value = [
            {
                "id": uuid4(),
                "transaction_date": date(2026, 12, 15),
                "created_at": datetime(2026, 12, 15, 7, 0, tzinfo=timezone.utc),
                "amount": Decimal("1000000.00"),
                "to_amount": Decimal("1000000.00"),
                "from_account_id": bank_id,
                "from_account_name": "VCB VND",
                "currency_code": "VND",
                "to_account_id": card_id,
                "to_account_name": "VCB Visa",
                "to_currency_code": "VND",
                "purpose": "credit_card_payment",
                "description": "Trả thẻ",
            }
        ]

        active_budget = SimpleNamespace(
            id=budget_id,
            name="Ngân sách T12",
            period_type="monthly",
            start_date=date(2026, 12, 1),
            end_date=date(2026, 12, 31),
            total_limit=Decimal("8000000.00"),
            status="active",
            created_at=now,
            updated_at=now,
        )
        self.budget_repo.list_budgets.return_value = [active_budget]
        self.budget_service.calculate_progress.return_value = BudgetProgressRead(
            budget_id=budget_id,
            name="Ngân sách T12",
            period_type="monthly",
            start_date=date(2026, 12, 1),
            end_date=date(2026, 12, 31),
            total_limit=Decimal("8000000.00"),
            total_spent=Decimal("2500000.00"),
            total_remaining=Decimal("5500000.00"),
            overall_percent_used=Decimal("31.25"),
            categories=[],
        )
        self.goal_repo.list_by_user.return_value = []
        self.dashboard_repo.get_pending_import_stats.return_value = (2, 15)
        self.notification_repo.count_unread.return_value = 3

        overview = self.service.get_overview(self.user, as_of=date(2026, 12, 15))

        # 1. Accounts & Net Worth: Assets = 10M + 5M = 15M, Liabilities = 2M, Net Worth = 13M
        self.assertEqual(overview.accounts_summary.total_assets_base, Decimal("15000000"))
        self.assertEqual(overview.accounts_summary.total_liabilities_base, Decimal("2000000"))
        self.assertEqual(overview.accounts_summary.net_worth_base, Decimal("13000000"))
        self.assertEqual(overview.accounts_summary.missing_rate_accounts_count, 1)
        self.assertEqual(overview.accounts_summary.missing_currencies, ["JPY"])

        # 2. Cashflow & MoM comparison: Income +25%, Expense +25%
        self.assertEqual(overview.cashflow_summary.income_base, Decimal("20000000"))
        self.assertEqual(overview.cashflow_summary.expense_base, Decimal("2500000"))
        self.assertEqual(overview.cashflow_summary.net_status, "surplus")
        self.assertEqual(overview.cashflow_summary.comparison.income_change_percent, 25.0)
        self.assertEqual(overview.cashflow_summary.comparison.expense_change_percent, 25.0)
        self.assertEqual(overview.cashflow_summary.fx_warnings.excluded_tx_count, 3)
        self.assertEqual(overview.cashflow_summary.fx_warnings.missing_currencies, ["JPY"])

        # 3. Daily cashflow spans full 15 days MTD with cumulative running totals
        self.assertEqual(len(overview.daily_cashflow), 15)
        self.assertEqual(overview.daily_cashflow[-1].cumulative_income_base, Decimal("20000000"))
        self.assertEqual(overview.daily_cashflow[-1].cumulative_expense_base, Decimal("2500000"))

        # 4. Expense breakdown capped at 5 + "__other__" = 6 items
        self.assertEqual(len(overview.expense_breakdown.items), 6)
        self.assertEqual(overview.expense_breakdown.items[-1].key, "__other__")
        self.assertEqual(overview.expense_breakdown.items[-1].amount_base, Decimal("300000"))

        # 5. Recent activity merged & sorted (Transfer on Dec 15 first, Tx on Dec 14 second)
        self.assertEqual(len(overview.recent_activity), 2)
        self.assertEqual(overview.recent_activity[0].entry_type, "transfer")
        self.assertEqual(overview.recent_activity[1].entry_type, "expense")

        # 6. Upcoming credit card due calculation
        self.assertEqual(len(overview.upcoming_credit_cards), 1)
        self.assertEqual(overview.upcoming_credit_cards[0].next_due_date, date(2026, 12, 20))
        self.assertEqual(overview.upcoming_credit_cards[0].days_until_due, 5)
        self.assertEqual(overview.upcoming_credit_cards[0].utilization_percent, 10.0)

        # 7. Pending imports & unread notifications
        self.assertEqual(overview.pending_imports.staged_batch_count, 2)
        self.assertEqual(overview.pending_imports.staged_valid_rows, 15)
        self.assertEqual(overview.unread_notifications_count, 3)

        # 8. Strictly READ-ONLY verification
        self.budget_service.calculate_progress.assert_called_once_with(
            self.user_id, budget_id, auto_trigger_alerts=False
        )
        self.db.commit.assert_not_called()

    def test_get_trends_carry_forward_net_worth(self) -> None:
        acc_id = uuid4()
        self.dashboard_repo.get_monthly_cashflow_grouped.return_value = [
            {
                "year": 2026,
                "month": 10,
                "currency_code": "VND",
                "kind": "income",
                "total_amount": Decimal("10000000.00"),
                "tx_count": 1,
            },
            {
                "year": 2026,
                "month": 12,
                "currency_code": "VND",
                "kind": "expense",
                "total_amount": Decimal("3000000.00"),
                "tx_count": 2,
            },
        ]
        self.account_repo.list_by_user.return_value = [
            SimpleNamespace(
                id=acc_id,
                currency_code="VND",
                current_balance=Decimal("7000000.00"),
                is_archived=False,
            )
        ]
        # Snapshot exists only in October (10M); November has no new snapshot -> must carry forward 10M!
        self.dashboard_repo.get_balance_snapshots_until.return_value = [
            {
                "account_id": acc_id,
                "currency_code": "VND",
                "snapshot_date": date(2026, 10, 12),
                "balance": Decimal("10000000.00"),
            }
        ]

        trends = self.service.get_trends(self.user, months=3, as_of=date(2026, 12, 15))

        self.assertEqual([p.month for p in trends.net_worth_history], ["2026-10", "2026-11", "2026-12"])
        self.assertEqual(trends.net_worth_history[0].net_worth_base, Decimal("10000000"))
        self.assertEqual(trends.net_worth_history[1].net_worth_base, Decimal("10000000"))
        self.assertEqual(trends.net_worth_history[2].net_worth_base, Decimal("7000000"))

    def test_get_breakdown_rejects_invalid_date_range(self) -> None:
        with self.assertRaises(DashboardValidationError):
            self.service.get_breakdown(
                self.user,
                from_date=date(2026, 12, 20),
                to_date=date(2026, 12, 10),
            )


if __name__ == "__main__":
    unittest.main()
