from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest

from app.core.errors import AppError
from app.models.loan import Loan
from app.schemas.loan import LoanCreate, LoanPaymentCreate
from app.services.loan_service import (
    LoanService,
    build_amortization_schedule,
    compute_due_status,
)


def _make_service():
    db = MagicMock()
    loan_repo = MagicMock()
    account_repo = MagicMock()
    category_repo = MagicMock()
    tx_repo = MagicMock()
    audit_repo = MagicMock()
    loan_repo.sum_paid_totals.return_value = (Decimal("0.00"), Decimal("0.00"))
    account_repo.list_by_user.return_value = []
    svc = LoanService(
        db=db,
        loan_repo=loan_repo,
        account_repo=account_repo,
        category_repo=category_repo,
        transaction_repo=tx_repo,
        audit_repo=audit_repo,
    )
    return svc, db, loan_repo, account_repo, category_repo, tx_repo


def _make_user(user_id=None):
    return SimpleNamespace(id=user_id or uuid4(), timezone="Asia/Ho_Chi_Minh", default_currency="VND")


def _make_account(user_id, balance=Decimal("50000000.00"), currency="VND", name="VCB"):
    return SimpleNamespace(
        id=uuid4(),
        user_id=user_id,
        name=name,
        currency_code=currency,
        current_balance=balance,
        is_archived=False,
        kind="bank",
    )


def _make_loan(
    user_id,
    *,
    direction="borrowing",
    principal=Decimal("12000000.00"),
    outstanding=Decimal("12000000.00"),
    interest_rate=Decimal("12.0000"),
    interest_type="reducing_balance",
    term_months=12,
    start_date=date(2026, 1, 1),
    due_date=date(2027, 1, 1),
    status="active",
    account_id=None,
):
    now = datetime.now(timezone.utc)
    return Loan(
        id=uuid4(),
        user_id=user_id,
        account_id=account_id,
        disbursement_tx_id=None,
        direction=direction,
        name="Test loan",
        counterparty_name="Vietcombank",
        counterparty_type="bank",
        lender="Vietcombank",
        currency_code="VND",
        principal=principal,
        outstanding_balance=outstanding,
        interest_rate=interest_rate,
        interest_type=interest_type,
        term_months=term_months,
        start_date=start_date,
        due_date=due_date,
        status=status,
        note=None,
        created_at=now,
        updated_at=now,
    )


def test_compute_due_status_variants():
    today = date(2026, 12, 19)
    assert compute_due_status("active", None, today) == (None, "flexible")
    assert compute_due_status("active", date(2026, 12, 15), today) == (-4, "overdue")
    assert compute_due_status("active", date(2026, 12, 22), today) == (3, "due_soon")
    assert compute_due_status("active", date(2027, 1, 15), today) == (27, "upcoming")
    assert compute_due_status("paid", date(2026, 12, 15), today) == (None, "settled")


def test_amortization_schedule_reducing_vs_flat():
    uid = uuid4()
    loan_red = _make_loan(uid, interest_type="reducing_balance")
    sched_red = build_amortization_schedule(loan_red)
    assert len(sched_red.items) == 12
    assert sched_red.items[-1].closing_balance == Decimal("0.00")
    assert sum(i.principal_payment for i in sched_red.items) == Decimal("12000000.00")
    assert sched_red.items[0].interest_payment > sched_red.items[-1].interest_payment

    loan_flat = _make_loan(uid, interest_type="flat")
    sched_flat = build_amortization_schedule(loan_flat)
    assert sched_flat.items[0].interest_payment == sched_flat.items[-1].interest_payment
    assert sched_flat.total_interest > sched_red.total_interest


def test_create_loan_disburse_via_account_borrowing_and_lending():
    svc, db, loan_repo, account_repo, _, tx_repo = _make_service()
    user = _make_user()
    acc = _make_account(user.id)
    account_repo.get_for_update.return_value = acc
    account_repo.get_by_id.return_value = acc
    account_repo.list_by_user.return_value = [acc]
    account_repo.update_balance_atomic.return_value = Decimal("60000000.00")

    payload = LoanCreate(
        direction="borrowing",
        name="Vay mua xe",
        counterparty_name="Anh Minh",
        counterparty_type="person",
        principal=Decimal("10000000.00"),
        disburse_via_account=True,
        account_id=acc.id,
        start_date=date(2026, 12, 19),
    )
    res = svc.create_loan(user, payload)
    assert res.direction == "borrowing"
    assert res.outstanding_balance == Decimal("10000000.00")
    assert res.due_status == "flexible"
    account_repo.update_balance_atomic.assert_called_once_with(acc.id, user.id, Decimal("10000000.00"))
    tx_created = tx_repo.create_transaction.call_args[0][0]
    assert tx_created.source == "loan_principal"
    assert tx_created.category_id is None
    assert tx_created.kind == "income"
    db.commit.assert_called_once()


def test_create_loan_tracking_only_does_not_touch_wallet():
    svc, db, _, account_repo, _, tx_repo = _make_service()
    user = _make_user()
    payload = LoanCreate(
        direction="lending",
        name="Cho Hùng mượn",
        counterparty_name="Hùng",
        counterparty_type="person",
        principal=Decimal("5000000.00"),
        outstanding_balance=Decimal("3000000.00"),
        disburse_via_account=False,
        start_date=date(2026, 10, 1),
        due_date=None,
    )
    res = svc.create_loan(user, payload)
    assert res.account_id is None
    assert res.outstanding_balance == Decimal("3000000.00")
    account_repo.update_balance_atomic.assert_not_called()
    tx_repo.create_transaction.assert_not_called()
    db.commit.assert_called_once()


def test_record_partial_and_full_payment_splits_principal_and_interest():
    svc, db, loan_repo, account_repo, category_repo, tx_repo = _make_service()
    user = _make_user()
    acc = _make_account(user.id, balance=Decimal("20000000.00"))
    loan = _make_loan(
        user.id,
        direction="borrowing",
        principal=Decimal("5000000.00"),
        outstanding=Decimal("5000000.00"),
        interest_rate=Decimal("10.0000"),
    )
    loan_repo.get_for_update.return_value = loan
    account_repo.get_for_update.return_value = acc
    account_repo.get_by_id.return_value = acc
    account_repo.list_by_user.return_value = [acc]
    account_repo.update_balance_atomic.return_value = Decimal("17800000.00")
    category_repo.get_system_by_code.return_value = SimpleNamespace(id=99)

    resp = svc.record_payment(
        user,
        loan.id,
        LoanPaymentCreate(
            settlement_account_id=acc.id,
            principal_amount=Decimal("2000000.00"),
            interest_amount=Decimal("200000.00"),
        ),
    )
    assert resp.loan.outstanding_balance == Decimal("3000000.00")
    assert resp.loan.status == "active"
    assert tx_repo.create_transaction.call_count == 2
    principal_tx = tx_repo.create_transaction.call_args_list[0][0][0]
    interest_tx = tx_repo.create_transaction.call_args_list[1][0][0]
    assert principal_tx.source == "loan_principal"
    assert principal_tx.category_id is None
    assert interest_tx.source == "loan_interest"
    assert interest_tx.category_id == 99

    # Final payment sets loan status to 'paid'
    account_repo.update_balance_atomic.return_value = Decimal("14800000.00")
    resp2 = svc.record_payment(
        user,
        loan.id,
        LoanPaymentCreate(
            settlement_account_id=acc.id,
            principal_amount=Decimal("3000000.00"),
            interest_amount=Decimal("0.00"),
        ),
    )
    assert resp2.loan.outstanding_balance == Decimal("0.00")
    assert resp2.loan.status == "paid"


def test_record_payment_rejects_overpayment():
    svc, _, loan_repo, _, _, _ = _make_service()
    user = _make_user()
    loan = _make_loan(user.id, outstanding=Decimal("1000000.00"))
    loan_repo.get_for_update.return_value = loan

    with pytest.raises(AppError) as exc:
        svc.record_payment(
            user,
            loan.id,
            LoanPaymentCreate(
                settlement_account_id=uuid4(),
                principal_amount=Decimal("1500000.00"),
                interest_amount=Decimal("0.00"),
            ),
        )
    assert exc.value.code == "OVERPAYMENT"


def test_delete_disbursed_loan_reverses_wallet_and_removes_transaction():
    svc, db, loan_repo, account_repo, _, tx_repo = _make_service()
    user = _make_user()
    acc = _make_account(user.id, balance=Decimal("40000000.00"))
    disb_tx_id = uuid4()

    # Case 1: User mistakenly created a LENDING loan (-10M from wallet) and deletes it -> wallet refunded (+10M)
    loan = _make_loan(user.id, direction="lending", principal=Decimal("10000000.00"), account_id=acc.id)
    loan.disbursement_tx_id = disb_tx_id
    disb_tx = SimpleNamespace(
        id=disb_tx_id,
        user_id=user.id,
        account_id=acc.id,
        kind="expense",
        amount=Decimal("10000000.00"),
        source="loan_principal",
    )
    loan_repo.get_for_update.return_value = loan
    loan_repo.count_payments.return_value = 0
    tx_repo.get_by_id.return_value = disb_tx
    account_repo.get_for_update.return_value = acc
    account_repo.update_balance_atomic.return_value = Decimal("50000000.00")

    svc.delete_loan(user, loan.id)

    account_repo.update_balance_atomic.assert_called_once_with(acc.id, user.id, Decimal("10000000.00"))
    tx_repo.delete_transaction.assert_called_once_with(disb_tx)
    loan_repo.delete.assert_called_once_with(loan)
    db.commit.assert_called_once()

