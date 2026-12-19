from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

from app.models.investment import InvestmentHolding, MarketCatalog
from app.schemas.investment import (
    AllocationWeights,
    HoldingCreate,
    SimulationRequest,
    TradeCreate,
)
from app.services.investment_service import (
    InvestmentService,
    compute_term_deposit_accrued_interest,
    compute_wac_after_buy,
)
from app.services.simulation_service import (
    SimulationService,
    calibrate_mu_sigma_from_prices,
    run_historical_backtest,
    run_monte_carlo_gbm,
)


def _user():
    return SimpleNamespace(id=uuid4(), timezone="Asia/Ho_Chi_Minh", default_currency="VND")


def _account(user_id, balance=Decimal("100000000.00"), kind="bank"):
    return SimpleNamespace(
        id=uuid4(),
        user_id=user_id,
        name="VCB",
        currency_code="VND",
        current_balance=balance,
        is_archived=False,
        kind=kind,
    )


def _catalog(symbol="NHAN_9999", asset_class="gold", buy=Decimal("8280000"), sell=Decimal("8450000"), rate=None):
    return MarketCatalog(
        id=uuid4(),
        symbol=symbol,
        name=symbol,
        asset_class=asset_class,
        unit="chỉ" if asset_class == "gold" else "cp",
        currency_code="VND",
        buy_price=buy,
        sell_price=sell,
        annual_rate=rate,
        term_months=12 if asset_class == "bank_rate" else None,
        expected_return_annual=Decimal("0.0920"),
        volatility_annual=Decimal("0.1400"),
        source="seed_baseline",
        updated_at=datetime.now(timezone.utc),
    )


def test_wac_and_term_deposit_accrued_interest():
    qty, avg = compute_wac_after_buy(
        Decimal("2"), Decimal("7000000"), Decimal("2"), Decimal("8000000"), Decimal("200000")
    )
    assert qty == Decimal("4.0000")
    assert avg == Decimal("7550000.00")

    accrued = compute_term_deposit_accrued_interest(
        principal=Decimal("100000000"),
        annual_rate_pct=Decimal("7.3"),
        start_date=date(2026, 1, 1),
        maturity_date=date(2027, 1, 1),
        as_of=date(2026, 7, 2),  # 182 days
    )
    assert accrued == Decimal("3640000.00")


def test_gold_valued_at_buy_price_and_capital_tx_excluded_from_budget():
    db = MagicMock()
    inv_repo = MagicMock()
    acc_repo = MagicMock()
    cat_repo = MagicMock()
    tx_repo = MagicMock()
    user = _user()
    acc = _account(user.id)
    gold_cat = _catalog("NHAN_9999", "gold", buy=Decimal("8280000"), sell=Decimal("8450000"))

    inv_repo.get_catalog_by_symbol.return_value = gold_cat
    inv_repo.get_catalog_by_id.return_value = gold_cat
    inv_repo.sum_realized_pnl_by_holding.return_value = Decimal("0.00")
    acc_repo.get_for_update.return_value = acc
    acc_repo.update_balance_atomic.return_value = Decimal("83100000.00")

    svc = InvestmentService(db, inv_repo, acc_repo, cat_repo, tx_repo)
    res = svc.create_holding(
        user,
        HoldingCreate(
            catalog_symbol="NHAN_9999",
            asset_type="gold",
            quantity=Decimal("2"),
            unit_cost=Decimal("8450000"),
            deduct_from_account=True,
            account_id=acc.id,
        ),
    )
    assert res.current_unit_price == Decimal("8280000.00")
    assert res.price_source == "market:NHAN_9999:buy_price"
    assert res.unrealized_pnl == Decimal("-340000.00")
    tx = tx_repo.create_transaction.call_args[0][0]
    assert tx.source == "investment_capital"
    assert tx.category_id is None


def test_sell_and_term_deposit_settlement_record_realized_pnl_and_yield():
    db = MagicMock()
    inv_repo = MagicMock()
    acc_repo = MagicMock()
    cat_repo = MagicMock()
    tx_repo = MagicMock()
    user = _user()
    acc = _account(user.id)
    now = datetime.now(timezone.utc)
    td = InvestmentHolding(
        id=uuid4(),
        user_id=user.id,
        catalog_id=None,
        asset_type="term_deposit",
        symbol="VCB_12M",
        name="Sổ VCB 12T",
        unit="sổ",
        currency_code="VND",
        quantity=Decimal("1.0000"),
        avg_cost=Decimal("50000000.00"),
        manual_price=None,
        interest_rate=Decimal("5.0000"),
        term_months=12,
        start_date=date(2025, 12, 19),
        maturity_date=date(2026, 12, 19),
        bank_name="VCB",
        status="active",
        created_at=now,
        updated_at=now,
    )
    inv_repo.get_holding_by_id.return_value = td
    inv_repo.sum_realized_pnl_by_holding.return_value = Decimal("2500000.00")
    acc_repo.get_for_update.return_value = acc
    acc_repo.update_balance_atomic.return_value = Decimal("152500000.00")
    cat_repo.get_system_by_code.return_value = SimpleNamespace(id=12)

    svc = InvestmentService(db, inv_repo, acc_repo, cat_repo, tx_repo)
    resp = svc.record_trade(
        user,
        td.id,
        TradeCreate(
            side="settle",
            quantity=Decimal("1"),
            unit_price=Decimal("52500000"),
            settlement_account_id=acc.id,
        ),
    )
    assert resp.holding.status == "closed"
    assert resp.trade.realized_pnl == Decimal("2500000.00")
    assert tx_repo.create_transaction.call_count == 2
    cap_tx = tx_repo.create_transaction.call_args_list[0][0][0]
    yield_tx = tx_repo.create_transaction.call_args_list[1][0][0]
    assert cap_tx.source == "investment_capital"
    assert cap_tx.amount == Decimal("50000000.00")
    assert yield_tx.source == "investment_yield"
    assert yield_tx.amount == Decimal("2500000.00")
    assert yield_tx.category_id == 12


def test_monte_carlo_gbm_determinism_and_ordering():
    kwargs = dict(
        initial_capital=50_000_000.0,
        monthly_dca=5_000_000.0,
        months=36,
        weights=(0.4, 0.3, 0.3),
        mus=(0.052, 0.09, 0.13),
        sigmas=(0.005, 0.14, 0.21),
        savings_rate_annual=0.052,
        annual_rebalance=True,
        n_simulations=400,
        seed=123,
    )
    res1 = run_monte_carlo_gbm(**kwargs)
    res2 = run_monte_carlo_gbm(**kwargs)
    assert res1["p50"] == res2["p50"]
    assert res1["win_rate_vs_savings_pct"] == res2["win_rate_vs_savings_pct"]
    for p10, p50, p90 in zip(res1["p10"], res1["p50"], res1["p90"]):
        assert p10 <= p50 <= p90
    assert res1["contributed"][-1] == 50_000_000.0 + 5_000_000.0 * 36
    assert 0.0 <= res1["win_rate_vs_savings_pct"] <= 100.0


def test_calibrate_and_historical_backtest():
    prices = [100.0 * (1.01 ** i) for i in range(18)]
    cal = calibrate_mu_sigma_from_prices(prices)
    assert cal is not None
    mu, sigma = cal
    assert mu > 0.08
    assert sigma >= 0.01

    dates = [date(2025 + (i // 12), (i % 12) + 1, 1) for i in range(13)]
    gold = [(d, 8_000_000.0 * (1.008 ** i)) for i, d in enumerate(dates)]
    eq = [(d, 20_000.0 * (1.012 ** i)) for i, d in enumerate(dates)]
    bt = run_historical_backtest(
        gold_series=gold,
        equity_series=eq,
        savings_rate_annual=0.05,
        weights=(0.4, 0.3, 0.3),
        initial_capital=100_000_000.0,
        monthly_dca=5_000_000.0,
        annual_rebalance=True,
    )
    assert bt is not None
    assert bt.months_tested == 12
    assert bt.final_value > bt.contributed_capital
    assert bt.total_return_pct > 0


def test_simulation_service_projects_net_worth_and_milestone():
    inv_repo = MagicMock()
    inv_svc = MagicMock()
    acc_repo = MagicMock()
    loan_repo = MagicMock()

    user = _user()
    acc_repo.list_by_user.return_value = [_account(user.id, Decimal("80000000.00"))]
    inv_svc.get_total_active_portfolio_value.return_value = Decimal("40000000.00")
    loan_repo.list_active_by_user.return_value = [
        SimpleNamespace(
            direction="borrowing",
            status="active",
            outstanding_balance=Decimal("24000000.00"),
            term_months=24,
        ),
        SimpleNamespace(
            direction="lending",
            status="active",
            outstanding_balance=Decimal("10000000.00"),
            term_months=None,
        ),
    ]
    inv_repo.get_catalog_by_symbol.return_value = None
    inv_repo.get_price_history.return_value = []

    sim = SimulationService(inv_repo, inv_svc, acc_repo, loan_repo)
    resp = sim.simulate(
        user,
        SimulationRequest(
            strategy="custom",
            weights=AllocationWeights(savings_pct=30, gold_pct=30, equity_pct=40),
            initial_capital=Decimal("50000000.00"),
            include_existing_portfolio=True,
            monthly_dca=Decimal("8000000.00"),
            years=3,
            n_simulations=300,
            random_seed=7,
            target_net_worth=Decimal("250000000.00"),
        ),
    )
    # Starting Net Worth = 80M cash + 40M portfolio + 10M lending - 24M borrowing = 106M
    assert resp.starting_net_worth == Decimal("106000000.00")
    assert len(resp.timeline) == 37
    assert resp.final_p10 <= resp.final_p50 <= resp.final_p90
    assert resp.milestone is not None
    assert resp.milestone.strategy_p50_month is not None
    # With 8M/month DCA + returns, strategy reaches 250M earlier than or equal to pure cash
    if resp.milestone.cash_only_month is not None:
        assert resp.milestone.strategy_p50_month <= resp.milestone.cash_only_month


def test_market_sync_parsers_and_xxe_guard():
    from app.services.market_sync_service import parse_sjc_gold_xml, parse_vndirect_eod_json

    sample_xml = b"""<?xml version="1.0" encoding="utf-8"?>
    <root>
      <ratelist updated="10:00">
        <city name="Ho Chi Minh">
          <item buy="84.200" sell="86.200" type="V\xc3\xa0ng SJC 1L, 10L, 1KG" />
          <item buy="83.100" sell="84.800" type="V\xc3\xa0ng nh\xe1\xba\xabn SJC 99,99% 1 ch\xe1\xbb\x89" />
        </city>
      </ratelist>
    </root>
    """
    quotes = parse_sjc_gold_xml(sample_xml)
    assert quotes["SJC"] == (Decimal("8420000.00"), Decimal("8620000.00"))
    assert quotes["NHAN_9999"] == (Decimal("8310000.00"), Decimal("8480000.00"))

    # Reject unsafe XML DOCTYPE
    try:
        parse_sjc_gold_xml(b"<!DOCTYPE foo><root/>")
        assert False, "Expected ValueError on DOCTYPE"
    except ValueError:
        pass

    # VNDirect EOD JSON (thousand VND -> VND) + monthly deduplication
    from app.services.market_sync_service import parse_vndirect_monthly_series

    parsed = parse_vndirect_eod_json({"s": "ok", "t": [1734480000, 1734566400], "c": [130.5, 134.2]})
    assert parsed is not None
    p_date, price_vnd = parsed
    assert price_vnd == Decimal("134200.00")
    assert isinstance(p_date, date)

    monthly = parse_vndirect_monthly_series(
        {
            "s": "ok",
            "t": [1730419200, 1731542400, 1733011200, 1734566400],  # Nov (2 pts), Dec (2 pts)
            "c": [45.0, 46.2, 46.5, 46.7],
        }
    )
    assert len(monthly) == 2
    assert monthly[0][1] == Decimal("46200.00")
    assert monthly[1][1] == Decimal("46700.00")

    # Split-discontinuity outlier guard in calibrate_mu_sigma_from_prices
    # 12 months steadily growing + 1 unadjusted 50% split cliff -> should not drag mu deeply negative
    split_prices = [90000.0 * (1.01 ** i) for i in range(12)] + [46700.0]
    cal_split = calibrate_mu_sigma_from_prices(split_prices)
    assert cal_split is not None and cal_split[0] > 0.05


def test_market_sync_scheduler_registration():
    from app.services.market_sync_service import create_market_sync_scheduler

    scheduler = create_market_sync_scheduler()
    job = scheduler.get_job("vn_market_price_sync")
    assert job is not None
    assert str(job.trigger.timezone) == "Asia/Ho_Chi_Minh"


def test_holding_and_portfolio_history_for_all_asset_types():
    from app.models.investment import MarketPriceHistory

    db = MagicMock()
    inv_repo = MagicMock()
    acc_repo = MagicMock()
    cat_repo = MagicMock()
    tx_repo = MagicMock()
    user = _user()
    now = datetime.now(timezone.utc)

    fpt_cat = _catalog("FPT", "stock", buy=Decimal("132000"), sell=Decimal("132000"))
    bank_cat = _catalog("TCB_12M", "bank_rate", buy=None, sell=None, rate=Decimal("5.2000"))

    fpt_holding = InvestmentHolding(
        id=uuid4(),
        user_id=user.id,
        catalog_id=fpt_cat.id,
        asset_type="stock",
        symbol="FPT",
        name="CTCP FPT",
        unit="cp",
        currency_code="VND",
        quantity=Decimal("100.0000"),
        avg_cost=Decimal("120000.00"),
        manual_price=None,
        status="active",
        created_at=now,
        updated_at=now,
    )
    td_holding = InvestmentHolding(
        id=uuid4(),
        user_id=user.id,
        catalog_id=None,
        asset_type="term_deposit",
        symbol="TCB_12M",
        name="Sổ TCB 12T",
        unit="sổ",
        currency_code="VND",
        quantity=Decimal("1.0000"),
        avg_cost=Decimal("50000000.00"),
        interest_rate=Decimal("5.2000"),
        term_months=12,
        start_date=date(2026, 6, 1),
        maturity_date=date(2027, 6, 1),
        status="active",
        created_at=now,
        updated_at=now,
    )

    fpt_hist = [
        MarketPriceHistory(catalog_id=fpt_cat.id, price_date=date(2026, m, 1), price=Decimal(str(115000 + m * 1500)))
        for m in range(7, 13)
    ]

    inv_repo.get_catalog_by_id.side_effect = lambda cid: fpt_cat if cid == fpt_cat.id else None
    inv_repo.get_catalog_by_symbol.side_effect = lambda s: bank_cat if s.upper() == "TCB_12M" else fpt_cat
    inv_repo.get_price_history.side_effect = lambda cid, limit_months=12, since_date=None: (
        [r for r in fpt_hist if since_date is None or r.price_date >= since_date]
        if cid == fpt_cat.id
        else []
    )
    inv_repo.get_holding_by_id.side_effect = lambda hid, uid: fpt_holding if hid == fpt_holding.id else td_holding
    inv_repo.list_holdings.return_value = [fpt_holding, td_holding]
    inv_repo.list_market_catalog.return_value = [fpt_cat, bank_cat]

    svc = InvestmentService(db, inv_repo, acc_repo, cat_repo, tx_repo)

    # 1. Per-holding stock chart
    h_stock = svc.get_holding_history(user, fpt_holding.id, months=6)
    assert len(h_stock.points) >= 6
    assert h_stock.points[-1].total_value == Decimal("13200000.00")

    # 2. Per-holding term deposit chart (monotonically non-decreasing accrued value)
    h_td = svc.get_holding_history(user, td_holding.id, months=6)
    assert len(h_td.points) >= 2
    assert h_td.points[-1].total_value >= h_td.points[0].total_value

    # 3. Portfolio aggregated history
    p_hist = svc.get_portfolio_history(user, months=6)
    assert len(p_hist.points) == 6
    assert p_hist.points[-1].total_cost_basis == Decimal("62000000.00")
    assert p_hist.points[-1].total_value > Decimal("62000000.00")

    # 4. Bank rate reference curve in market history (even with 0 rows in DB)
    m_bank = svc.get_market_history("TCB_12M", months=12)
    assert len(m_bank.points) == 12
    assert m_bank.points[-1].price > m_bank.points[0].price


def test_custom_multi_asset_portfolio_simulation_and_estimated_units():
    from app.models.investment import MarketPriceHistory
    from app.schemas.investment import CustomAssetAllocation

    inv_repo = MagicMock()
    inv_svc = MagicMock()
    acc_repo = MagicMock()
    loan_repo = MagicMock()
    user = _user()

    cats = {
        "FPT": _catalog("FPT", "stock", buy=Decimal("132000"), sell=Decimal("132000")),
        "VCB": _catalog("VCB", "stock", buy=Decimal("93000"), sell=Decimal("93000")),
        "NHAN_9999": _catalog("NHAN_9999", "gold", buy=Decimal("8280000"), sell=Decimal("8450000")),
        "TCB_12M": _catalog("TCB_12M", "bank_rate", buy=None, sell=None, rate=Decimal("5.2000")),
    }
    dates = [date(2025 + (i // 12), (i % 12) + 1, 1) for i in range(13)]
    hist_map = {
        cats["FPT"].id: [MarketPriceHistory(catalog_id=cats["FPT"].id, price_date=d, price=Decimal(str(110000 + i * 1800))) for i, d in enumerate(dates)],
        cats["VCB"].id: [MarketPriceHistory(catalog_id=cats["VCB"].id, price_date=d, price=Decimal(str(85000 + i * 700))) for i, d in enumerate(dates)],
        cats["NHAN_9999"].id: [MarketPriceHistory(catalog_id=cats["NHAN_9999"].id, price_date=d, price=Decimal(str(7500000 + i * 65000))) for i, d in enumerate(dates)],
    }

    inv_repo.get_catalog_by_symbol.side_effect = lambda s: cats.get(s.upper())
    inv_repo.get_price_history.side_effect = lambda cid, limit_months=36, since_date=None: hist_map.get(cid, [])
    inv_svc.get_total_active_portfolio_value.return_value = Decimal("0.00")
    acc_repo.list_by_user.return_value = [_account(user.id, Decimal("50000000.00"))]
    loan_repo.list_active_by_user.return_value = []

    sim = SimulationService(inv_repo, inv_svc, acc_repo, loan_repo)
    resp = sim.simulate(
        user,
        SimulationRequest(
            strategy="custom",
            custom_allocations=[
                CustomAssetAllocation(symbol="FPT", weight_pct=35),
                CustomAssetAllocation(symbol="VCB", weight_pct=20),
                CustomAssetAllocation(symbol="NHAN_9999", weight_pct=25),
                CustomAssetAllocation(symbol="TCB_12M", weight_pct=20),
            ],
            initial_capital=Decimal("50000000.00"),
            include_existing_portfolio=False,
            monthly_dca=Decimal("3000000.00"),
            years=3,
            n_simulations=300,
            random_seed=42,
        ),
    )
    assert len(resp.assumptions) == 4
    fpt_a = next(a for a in resp.assumptions if a.symbol == "FPT")
    assert fpt_a.allocated_initial_amount == Decimal("17500000.00")
    assert fpt_a.estimated_units is not None and fpt_a.estimated_units > Decimal("130")
    assert resp.weights.equity_pct == 55.0
    assert resp.weights.gold_pct == 25.0
    assert resp.weights.savings_pct == 20.0
    assert resp.final_p10 <= resp.final_p50 <= resp.final_p90
    assert resp.backtest is not None and resp.backtest.months_tested == 12


def test_daily_series_and_since_purchase_date():
    from app.models.investment import MarketPriceHistory
    from app.services.market_sync_service import parse_vndirect_daily_series

    # 4 daily trading points within recent 365d -> all 4 preserved
    daily = parse_vndirect_daily_series(
        {
            "s": "ok",
            "t": [1734307200, 1734393600, 1734480000, 1734566400],
            "c": [128.0, 129.5, 131.0, 132.0],
        },
        daily_window_days=365,
    )
    assert len(daily) == 4
    assert daily[-1][1] == Decimal("132000.00")

    # Holding with explicit purchase date (trade_date)
    db = MagicMock()
    inv_repo = MagicMock()
    acc_repo = MagicMock()
    cat_repo = MagicMock()
    tx_repo = MagicMock()
    user = _user()
    fpt_cat = _catalog("FPT", "stock", buy=Decimal("132000"), sell=Decimal("132000"))
    inv_repo.get_catalog_by_symbol.return_value = fpt_cat
    inv_repo.get_catalog_by_id.return_value = fpt_cat
    inv_repo.sum_realized_pnl_by_holding.return_value = Decimal("0.00")

    svc = InvestmentService(db, inv_repo, acc_repo, cat_repo, tx_repo)
    created = svc.create_holding(
        user,
        HoldingCreate(
            catalog_symbol="FPT",
            asset_type="stock",
            quantity=Decimal("100"),
            unit_cost=Decimal("125000"),
            trade_date=date(2026, 12, 10),
        ),
    )
    assert created.start_date == date(2026, 12, 10)

    # Daily history filtered since_purchase=True
    saved_holding = inv_repo.create_holding.call_args[0][0]
    daily_rows = [
        MarketPriceHistory(catalog_id=fpt_cat.id, price_date=date(2026, 12, d), price=Decimal(str(120000 + d * 600)))
        for d in range(1, 20)
    ]
    inv_repo.get_holding_by_id.return_value = saved_holding
    inv_repo.get_price_history.side_effect = lambda cid, limit_months=None, since_date=None: [
        r for r in daily_rows if since_date is None or r.price_date >= since_date
    ]
    h_daily = svc.get_holding_history(user, saved_holding.id, days=30, since_purchase=True)
    assert h_daily.granularity == "daily"
    assert h_daily.purchase_date == date(2026, 12, 10)
    assert all(pt.as_of_date >= date(2026, 12, 10) for pt in h_daily.points)
    assert len(h_daily.points) >= 10




