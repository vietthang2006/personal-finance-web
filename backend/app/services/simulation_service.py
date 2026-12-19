import math
import random
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from dateutil.relativedelta import relativedelta

from app.core.datetime_utils import get_user_today
from app.models.user import User
from app.repositories import AccountRepository, InvestmentRepository
from app.repositories.planning.loan_repository import LoanRepository
from app.schemas.investment import (
    AllocationWeights,
    AssetAssumption,
    BacktestPoint,
    HistoricalBacktestResult,
    MilestoneEstimate,
    SimulationPercentilePoint,
    SimulationRequest,
    SimulationResponse,
)
from app.services.investment_service import InvestmentService

MONEY_Q = Decimal("0.01")
LIQUID_KINDS = frozenset({"cash", "bank", "e_wallet", "savings"})

PRESET_WEIGHTS: dict[str, AllocationWeights] = {
    "conservative": AllocationWeights(savings_pct=70.0, gold_pct=20.0, equity_pct=10.0),
    "balanced": AllocationWeights(savings_pct=40.0, gold_pct=30.0, equity_pct=30.0),
    "growth": AllocationWeights(savings_pct=15.0, gold_pct=25.0, equity_pct=60.0),
}


def _qm(val: float | Decimal) -> Decimal:
    return Decimal(str(val)).quantize(MONEY_Q, rounding=ROUND_HALF_UP)


def _percentile(sorted_vals: list[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    pos = (len(sorted_vals) - 1) * (p / 100.0)
    lo = int(math.floor(pos))
    hi = min(lo + 1, len(sorted_vals) - 1)
    frac = pos - lo
    return sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac


def _max_drawdown_pct(values: list[float]) -> float:
    peak = 0.0
    max_dd = 0.0
    for v in values:
        if v > peak:
            peak = v
        if peak > 0:
            dd = (peak - v) / peak * 100.0
            if dd > max_dd:
                max_dd = dd
    return round(max_dd, 2)


def _resample_series_monthly(raw_series: list[tuple[date, float]]) -> list[tuple[date, float]]:
    """Downsamples daily/mixed price points to 1 latest-day point per calendar month for monthly GBM/backtest."""
    by_month: dict[tuple[int, int], tuple[date, float]] = {}
    for dt, price in raw_series:
        ym = (dt.year, dt.month)
        prev = by_month.get(ym)
        if prev is None or dt >= prev[0]:
            by_month[ym] = (dt, price)
    return [by_month[k] for k in sorted(by_month.keys())]


def calibrate_mu_sigma_from_prices(prices: list[float]) -> tuple[float, float] | None:
    """Calibrates annualized drift (mu) and volatility (sigma) from monthly price series."""
    if len(prices) < 6:
        return None
    log_rets: list[float] = []
    for prev, curr in zip(prices, prices[1:]):
        if prev > 0 and curr > 0:
            lr = math.log(curr / prev)
            # Filter extreme single-month discontinuities (e.g. unadjusted stock splits / seed-to-live cliffs)
            if abs(lr) <= 0.45:
                log_rets.append(lr)
    if len(log_rets) < 5:
        return None
    mean_m = sum(log_rets) / len(log_rets)
    var_m = sum((r - mean_m) ** 2 for r in log_rets) / max(1, len(log_rets) - 1)
    sigma_ann = math.sqrt(var_m * 12.0)
    mu_ann = mean_m * 12.0 + 0.5 * sigma_ann * sigma_ann
    # Clamp unreasonable short-sample extremes
    mu_ann = max(-0.15, min(0.35, mu_ann))
    sigma_ann = max(0.01, min(0.60, sigma_ann))
    return mu_ann, sigma_ann


def run_monte_carlo_gbm_multi(
    *,
    initial_capital: float,
    monthly_dca: float,
    months: int,
    weights: list[float],
    mus: list[float],
    sigmas: list[float],
    savings_rate_annual: float,
    annual_rebalance: bool,
    n_simulations: int,
    seed: int | None,
) -> dict:
    """N-asset Monte Carlo GBM simulator with monthly DCA & optional annual rebalancing."""
    rng = random.Random(seed)
    dt = 1.0 / 12.0
    sqrt_dt = math.sqrt(dt)
    k = len(weights)

    drifts = [(mus[i] - 0.5 * sigmas[i] * sigmas[i]) * dt for i in range(k)]
    vols = [sigmas[i] * sqrt_dt for i in range(k)]
    monthly_savings_factor = (1.0 + savings_rate_annual) ** dt

    contributed = [initial_capital]
    savings_bench = [initial_capital]
    for _ in range(1, months + 1):
        contributed.append(contributed[-1] + monthly_dca)
        savings_bench.append(savings_bench[-1] * monthly_savings_factor + monthly_dca)

    month_samples: list[list[float]] = [[] for _ in range(months + 1)]
    drawdowns: list[float] = []
    beat_savings = 0
    beat_cash = 0

    for _ in range(n_simulations):
        buckets = [initial_capital * weights[i] for i in range(k)]
        total = initial_capital
        peak = total
        path_max_dd = 0.0
        month_samples[0].append(total)

        for m in range(1, months + 1):
            for i in range(k):
                z = rng.gauss(0.0, 1.0)
                buckets[i] *= math.exp(drifts[i] + vols[i] * z)
                if monthly_dca > 0:
                    buckets[i] += monthly_dca * weights[i]

            total = sum(buckets)

            if annual_rebalance and m % 12 == 0 and m < months and total > 0:
                buckets = [total * weights[i] for i in range(k)]

            if total > peak:
                peak = total
            if peak > 0:
                dd = (peak - total) / peak * 100.0
                if dd > path_max_dd:
                    path_max_dd = dd

            month_samples[m].append(total)

        drawdowns.append(path_max_dd)
        if total > savings_bench[-1]:
            beat_savings += 1
        if total > contributed[-1]:
            beat_cash += 1

    p10_curve: list[float] = []
    p50_curve: list[float] = []
    p90_curve: list[float] = []
    for samples in month_samples:
        samples.sort()
        p10_curve.append(_percentile(samples, 10.0))
        p50_curve.append(_percentile(samples, 50.0))
        p90_curve.append(_percentile(samples, 90.0))

    drawdowns.sort()
    return {
        "contributed": contributed,
        "savings_benchmark": savings_bench,
        "p10": p10_curve,
        "p50": p50_curve,
        "p90": p90_curve,
        "median_max_drawdown_pct": round(_percentile(drawdowns, 50.0), 2),
        "win_rate_vs_savings_pct": round(beat_savings * 100.0 / n_simulations, 1),
        "win_rate_vs_cash_pct": round(beat_cash * 100.0 / n_simulations, 1),
    }


def run_monte_carlo_gbm(
    *,
    initial_capital: float,
    monthly_dca: float,
    months: int,
    weights: tuple[float, float, float],  # (savings, gold, equity) summing to 1.0
    mus: tuple[float, float, float],
    sigmas: tuple[float, float, float],
    savings_rate_annual: float,
    annual_rebalance: bool,
    n_simulations: int,
    seed: int | None,
) -> dict:
    """3-bucket convenience wrapper around run_monte_carlo_gbm_multi."""
    return run_monte_carlo_gbm_multi(
        initial_capital=initial_capital,
        monthly_dca=monthly_dca,
        months=months,
        weights=list(weights),
        mus=list(mus),
        sigmas=list(sigmas),
        savings_rate_annual=savings_rate_annual,
        annual_rebalance=annual_rebalance,
        n_simulations=n_simulations,
        seed=seed,
    )


def run_historical_backtest_multi(
    *,
    asset_specs: list[dict],  # [{"weight": float, "bucket": str, "rate_annual": float, "series": list[(date, float)]}]
    savings_rate_annual: float,
    initial_capital: float,
    monthly_dca: float,
    annual_rebalance: bool,
) -> HistoricalBacktestResult | None:
    """Backtests an N-asset portfolio (mixing bank rates + price-series assets) on aligned VN history."""
    series_maps: list[dict[date, float] | None] = []
    common_dates: set[date] | None = None
    for spec in asset_specs:
        s = spec.get("series") or []
        if s:
            dmap = dict(s)
            series_maps.append(dmap)
            common_dates = set(dmap.keys()) if common_dates is None else (common_dates & set(dmap.keys()))
        else:
            series_maps.append(None)

    if not common_dates or len(common_dates) < 3:
        return None

    dates_sorted = sorted(common_dates)
    k = len(asset_specs)
    weights = [s["weight"] for s in asset_specs]
    monthly_sav_bench = (1.0 + savings_rate_annual) ** (1.0 / 12.0)

    buckets = [initial_capital * w for w in weights]
    sav_only = initial_capital
    contributed = initial_capital

    points: list[BacktestPoint] = [
        BacktestPoint(
            price_date=dates_sorted[0],
            contributed_capital=_qm(contributed),
            portfolio_value=_qm(initial_capital),
            savings_value=_qm(sav_only),
        )
    ]
    values = [initial_capital]

    for idx in range(1, len(dates_sorted)):
        prev_d, curr_d = dates_sorted[idx - 1], dates_sorted[idx]
        for i in range(k):
            dmap = series_maps[i]
            if dmap is not None:
                buckets[i] *= dmap[curr_d] / dmap[prev_d]
            else:
                r_m = (1.0 + asset_specs[i]["rate_annual"]) ** (1.0 / 12.0)
                buckets[i] *= r_m
            if monthly_dca > 0:
                buckets[i] += monthly_dca * weights[i]

        sav_only = sav_only * monthly_sav_bench + monthly_dca
        if monthly_dca > 0:
            contributed += monthly_dca

        total = sum(buckets)
        if annual_rebalance and idx % 12 == 0 and idx < len(dates_sorted) - 1 and total > 0:
            buckets = [total * w for w in weights]

        values.append(total)
        points.append(
            BacktestPoint(
                price_date=curr_d,
                contributed_capital=_qm(contributed),
                portfolio_value=_qm(total),
                savings_value=_qm(sav_only),
            )
        )

    final_val = values[-1]
    ret_amt = final_val - contributed
    ret_pct = (ret_amt / contributed * 100.0) if contributed > 0 else 0.0
    years_tested = (len(dates_sorted) - 1) / 12.0
    cagr = (
        ((final_val / contributed) ** (1.0 / years_tested) - 1.0) * 100.0
        if contributed > 0 and final_val > 0 and years_tested > 0
        else 0.0
    )

    return HistoricalBacktestResult(
        months_tested=len(dates_sorted) - 1,
        start_date=dates_sorted[0],
        end_date=dates_sorted[-1],
        contributed_capital=_qm(contributed),
        final_value=_qm(final_val),
        total_return_amount=_qm(ret_amt),
        total_return_pct=round(ret_pct, 2),
        cagr_pct=round(cagr, 2),
        max_drawdown_pct=_max_drawdown_pct(values),
        points=points,
    )


def run_historical_backtest(
    *,
    gold_series: list[tuple[date, float]],
    equity_series: list[tuple[date, float]],
    savings_rate_annual: float,
    weights: tuple[float, float, float],
    initial_capital: float,
    monthly_dca: float,
    annual_rebalance: bool,
) -> HistoricalBacktestResult | None:
    """Backtests DCA + optional annual rebalancing on real aligned VN monthly prices."""
    gold_map = dict(gold_series)
    eq_map = dict(equity_series)
    common_dates = sorted(set(gold_map.keys()) & set(eq_map.keys()))
    if len(common_dates) < 3:
        return None

    w_s, w_g, w_e = weights
    monthly_sav = (1.0 + savings_rate_annual) ** (1.0 / 12.0)

    b_s = initial_capital * w_s
    b_g = initial_capital * w_g
    b_e = initial_capital * w_e
    sav_only = initial_capital
    contributed = initial_capital

    points: list[BacktestPoint] = [
        BacktestPoint(
            price_date=common_dates[0],
            contributed_capital=_qm(contributed),
            portfolio_value=_qm(initial_capital),
            savings_value=_qm(sav_only),
        )
    ]
    values = [initial_capital]

    for idx in range(1, len(common_dates)):
        prev_d, curr_d = common_dates[idx - 1], common_dates[idx]
        r_g = gold_map[curr_d] / gold_map[prev_d]
        r_e = eq_map[curr_d] / eq_map[prev_d]

        b_s *= monthly_sav
        b_g *= r_g
        b_e *= r_e
        sav_only = sav_only * monthly_sav + monthly_dca

        if monthly_dca > 0:
            b_s += monthly_dca * w_s
            b_g += monthly_dca * w_g
            b_e += monthly_dca * w_e
            contributed += monthly_dca

        total = b_s + b_g + b_e
        if annual_rebalance and idx % 12 == 0 and idx < len(common_dates) - 1 and total > 0:
            b_s = total * w_s
            b_g = total * w_g
            b_e = total * w_e

        values.append(total)
        points.append(
            BacktestPoint(
                price_date=curr_d,
                contributed_capital=_qm(contributed),
                portfolio_value=_qm(total),
                savings_value=_qm(sav_only),
            )
        )

    final_val = values[-1]
    ret_amt = final_val - contributed
    ret_pct = (ret_amt / contributed * 100.0) if contributed > 0 else 0.0
    years_tested = (len(common_dates) - 1) / 12.0
    cagr = (
        ((final_val / contributed) ** (1.0 / years_tested) - 1.0) * 100.0
        if contributed > 0 and final_val > 0 and years_tested > 0
        else 0.0
    )

    return HistoricalBacktestResult(
        months_tested=len(common_dates) - 1,
        start_date=common_dates[0],
        end_date=common_dates[-1],
        contributed_capital=_qm(contributed),
        final_value=_qm(final_val),
        total_return_amount=_qm(ret_amt),
        total_return_pct=round(ret_pct, 2),
        cagr_pct=round(cagr, 2),
        max_drawdown_pct=_max_drawdown_pct(values),
        points=points,
    )


def _project_debt_schedule(loans, months: int) -> list[float]:
    """Simple linear monthly reduction for active borrowing loans (total remaining per month)."""
    remaining = [0.0] * (months + 1)
    for loan in loans:
        if loan.direction != "borrowing" or loan.status != "active":
            continue
        bal = float(loan.outstanding_balance)
        term = loan.term_months if loan.term_months and loan.term_months > 0 else None
        if term is None:
            for m in range(months + 1):
                remaining[m] += bal
        else:
            step = bal / term
            for m in range(months + 1):
                remaining[m] += max(0.0, bal - step * m)
    return remaining


class SimulationService:
    def __init__(
        self,
        investment_repo: InvestmentRepository,
        investment_service: InvestmentService,
        account_repo: AccountRepository,
        loan_repo: LoanRepository | None = None,
    ) -> None:
        self.investment_repo = investment_repo
        self.investment_service = investment_service
        self.account_repo = account_repo
        self.loan_repo = loan_repo

    def _resolve_bucket_params(
        self, symbol: str, bucket: str, default_mu: float, default_sigma: float, override_rate: float | None = None
    ) -> tuple[float, float, str, list[tuple[date, float]]]:
        if bucket == "savings" and override_rate is not None:
            return override_rate / 100.0, 0.005, "user_override", []

        cat = self.investment_repo.get_catalog_by_symbol(symbol)
        series: list[tuple[date, float]] = []
        if cat is not None:
            if bucket == "savings" and cat.annual_rate is not None:
                return float(cat.annual_rate) / 100.0, max(0.005, float(cat.volatility_annual)), "catalog_default", []
            hist = self.investment_repo.get_price_history(cat.id, limit_months=None)
            raw_series = [(p.price_date, float(p.price)) for p in hist]
            series = _resample_series_monthly(raw_series)[-36:]
            if len(series) >= 6:
                cal = calibrate_mu_sigma_from_prices([p for _, p in series])
                if cal is not None:
                    # Shrink short-sample drift toward long-run catalog prior & floor volatility
                    # so calm short-term windows do not underestimate downside tail risk.
                    prior_mu = float(cat.expected_return_annual)
                    prior_sigma = float(cat.volatility_annual)
                    blended_mu = 0.5 * cal[0] + 0.5 * prior_mu if prior_mu > 0 else cal[0]
                    floored_sigma = max(cal[1], prior_sigma)
                    return blended_mu, floored_sigma, "historical_series", series
            return float(cat.expected_return_annual), float(cat.volatility_annual), "catalog_default", series

        return default_mu, default_sigma, "catalog_default", series

    def simulate(self, user: User, req: SimulationRequest) -> SimulationResponse:
        today = get_user_today(getattr(user, "timezone", None))
        base_currency = (getattr(user, "default_currency", None) or "VND").upper()
        months = req.years * 12

        weights_obj = (
            req.weights
            if req.strategy == "custom" and req.weights is not None
            else PRESET_WEIGHTS.get(req.strategy, PRESET_WEIGHTS["balanced"])
        )
        w_tuple = (
            weights_obj.savings_pct / 100.0,
            weights_obj.gold_pct / 100.0,
            weights_obj.equity_pct / 100.0,
        )

        # User's real financial snapshot
        accounts = self.account_repo.list_by_user(user.id, include_archived=False)
        liquid_cash = Decimal("0.00")
        cc_debt = Decimal("0.00")
        for acc in accounts:
            bal = acc.current_balance
            if bal < 0:
                cc_debt += abs(bal)
            elif acc.kind in LIQUID_KINDS:
                liquid_cash += bal

        existing_portfolio = self.investment_service.get_total_active_portfolio_value(user.id, today)

        active_loans = self.loan_repo.list_active_by_user(user.id) if self.loan_repo else []
        borrowing_debt = sum(
            (l.outstanding_balance for l in active_loans if l.direction == "borrowing"),
            Decimal("0.00"),
        )
        lending_receivable = sum(
            (l.outstanding_balance for l in active_loans if l.direction == "lending"),
            Decimal("0.00"),
        )
        total_debt = cc_debt + borrowing_debt
        starting_net_worth = _qm(liquid_cash + existing_portfolio + lending_receivable - total_debt)

        # Investment simulation capital base
        # Avoid double-counting: if user invests `initial_capital` from liquid cash, uninvested cash decreases accordingly
        extra_capital = min(req.initial_capital, liquid_cash) if liquid_cash > 0 else req.initial_capital
        uninvested_cash_remaining = max(0.0, float(liquid_cash - extra_capital))
        base_portfolio_for_sim = float(existing_portfolio) if req.include_existing_portfolio else 0.0
        initial_invest_base = base_portfolio_for_sim + float(req.initial_capital)
        monthly_dca_f = float(req.monthly_dca)

        # Resolve either custom N-asset portfolio or 3-bucket preset portfolio
        mu_bench_sav, _, _, _ = self._resolve_bucket_params(
            req.savings_symbol, "savings", 0.052, 0.005, override_rate=req.savings_rate_override
        )

        assumptions: list[AssetAssumption] = []
        sim_weights: list[float] = []
        sim_mus: list[float] = []
        sim_sigmas: list[float] = []
        backtest_specs: list[dict] = []

        if req.custom_allocations is not None:
            bucket_totals = {"savings": 0.0, "gold": 0.0, "equity": 0.0}
            for item in req.custom_allocations:
                cat = self.investment_repo.get_catalog_by_symbol(item.symbol)
                if cat is not None:
                    if cat.asset_class == "bank_rate":
                        bucket = "savings"
                    elif cat.asset_class == "gold":
                        bucket = "gold"
                    else:
                        bucket = "equity"
                else:
                    bucket = "equity"

                default_mu = 0.052 if bucket == "savings" else (0.09 if bucket == "gold" else 0.125)
                default_sg = 0.005 if bucket == "savings" else (0.14 if bucket == "gold" else 0.21)
                mu_i, sg_i, src_i, series_i = self._resolve_bucket_params(
                    item.symbol,
                    bucket,
                    default_mu,
                    default_sg,
                    override_rate=req.savings_rate_override if bucket == "savings" else None,
                )
                w_frac = item.weight_pct / 100.0
                bucket_totals[bucket] += item.weight_pct
                sim_weights.append(w_frac)
                sim_mus.append(mu_i)
                sim_sigmas.append(sg_i)
                backtest_specs.append(
                    {"weight": w_frac, "bucket": bucket, "rate_annual": mu_i, "series": series_i}
                )

                alloc_amt = _qm(initial_invest_base * w_frac)
                unit_p = (
                    _qm(cat.sell_price or cat.buy_price)
                    if cat is not None and (cat.sell_price or cat.buy_price)
                    else None
                )
                est_units = (
                    (alloc_amt / unit_p).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
                    if unit_p is not None and unit_p > 0
                    else None
                )
                assumptions.append(
                    AssetAssumption(
                        bucket=bucket,  # type: ignore[arg-type]
                        symbol=item.symbol,
                        name=cat.name if cat is not None else item.symbol,
                        unit=cat.unit if cat is not None else None,
                        current_unit_price=unit_p,
                        allocated_initial_amount=alloc_amt,
                        estimated_units=est_units,
                        weight_pct=round(item.weight_pct, 2),
                        expected_return_annual_pct=round(mu_i * 100.0, 2),
                        volatility_annual_pct=round(sg_i * 100.0, 2),
                        calibration_source=src_i,  # type: ignore[arg-type]
                    )
                )

            weights_obj = AllocationWeights(
                savings_pct=round(bucket_totals["savings"], 2),
                gold_pct=round(bucket_totals["gold"], 2),
                equity_pct=round(100.0 - round(bucket_totals["savings"], 2) - round(bucket_totals["gold"], 2), 2),
            )
        else:
            # 3-bucket preset / custom weights mode
            triplets = [
                ("savings", req.savings_symbol, weights_obj.savings_pct, 0.052, 0.005, req.savings_rate_override),
                ("gold", req.gold_symbol, weights_obj.gold_pct, 0.09, 0.14, None),
                ("equity", req.equity_symbol, weights_obj.equity_pct, 0.125, 0.21, None),
            ]
            for bucket, sym, w_pct, def_mu, def_sg, ov_rate in triplets:
                cat = self.investment_repo.get_catalog_by_symbol(sym)
                mu_i, sg_i, src_i, series_i = self._resolve_bucket_params(
                    sym, bucket, def_mu, def_sg, override_rate=ov_rate
                )
                w_frac = w_pct / 100.0
                sim_weights.append(w_frac)
                sim_mus.append(mu_i)
                sim_sigmas.append(sg_i)
                backtest_specs.append(
                    {"weight": w_frac, "bucket": bucket, "rate_annual": mu_i, "series": series_i}
                )
                alloc_amt = _qm(initial_invest_base * w_frac)
                unit_p = (
                    _qm(cat.sell_price or cat.buy_price)
                    if cat is not None and (cat.sell_price or cat.buy_price)
                    else None
                )
                est_units = (
                    (alloc_amt / unit_p).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
                    if unit_p is not None and unit_p > 0
                    else None
                )
                assumptions.append(
                    AssetAssumption(
                        bucket=bucket,  # type: ignore[arg-type]
                        symbol=sym,
                        name=cat.name if cat is not None else sym,
                        unit=cat.unit if cat is not None else None,
                        current_unit_price=unit_p,
                        allocated_initial_amount=alloc_amt,
                        estimated_units=est_units,
                        weight_pct=w_pct,
                        expected_return_annual_pct=round(mu_i * 100.0, 2),
                        volatility_annual_pct=round(sg_i * 100.0, 2),
                        calibration_source=src_i,  # type: ignore[arg-type]
                    )
                )

        mc = run_monte_carlo_gbm_multi(
            initial_capital=initial_invest_base,
            monthly_dca=monthly_dca_f,
            months=months,
            weights=sim_weights,
            mus=sim_mus,
            sigmas=sim_sigmas,
            savings_rate_annual=mu_bench_sav,
            annual_rebalance=req.annual_rebalance,
            n_simulations=req.n_simulations,
            seed=req.random_seed,
        )

        # Debt payoff projection
        borrowing_schedule = _project_debt_schedule(active_loans, months)
        static_offset = float(lending_receivable - cc_debt)
        excluded_portfolio = 0.0 if req.include_existing_portfolio else float(existing_portfolio)

        timeline: list[SimulationPercentilePoint] = []
        strategy_hit_m: int | None = None
        cash_hit_m: int | None = None
        target_f = float(req.target_net_worth) if req.target_net_worth is not None else None

        for m in range(months + 1):
            label_dt = today + relativedelta(months=m)
            debt_rem = borrowing_schedule[m]
            contrib = mc["contributed"][m]
            p10 = mc["p10"][m]
            p50 = mc["p50"][m]
            p90 = mc["p90"][m]
            sav = mc["savings_benchmark"][m]

            # Net Worth = uninvested_cash + excluded_portfolio + investment_value + lending - cc_debt - remaining_borrowing
            base_adj = uninvested_cash_remaining + excluded_portfolio + static_offset - debt_rem
            nw_cash = base_adj + contrib
            nw_p10 = base_adj + p10
            nw_p50 = base_adj + p50
            nw_p90 = base_adj + p90

            if target_f is not None:
                if strategy_hit_m is None and nw_p50 >= target_f:
                    strategy_hit_m = m
                if cash_hit_m is None and nw_cash >= target_f:
                    cash_hit_m = m

            timeline.append(
                SimulationPercentilePoint(
                    month=m,
                    label_date=label_dt,
                    contributed_capital=_qm(contrib),
                    p10_value=_qm(p10),
                    p50_value=_qm(p50),
                    p90_value=_qm(p90),
                    savings_benchmark_value=_qm(sav),
                    cash_only_net_worth=_qm(nw_cash),
                    projected_net_worth_p10=_qm(nw_p10),
                    projected_net_worth_p50=_qm(nw_p50),
                    projected_net_worth_p90=_qm(nw_p90),
                    projected_debt_remaining=_qm(debt_rem + float(cc_debt)),
                )
            )

        total_contributed = mc["contributed"][-1]
        final_p50 = mc["p50"][-1]
        ret_p50_amt = final_p50 - total_contributed
        ret_p50_pct = (ret_p50_amt / total_contributed * 100.0) if total_contributed > 0 else 0.0
        cagr_p50 = (
            ((final_p50 / total_contributed) ** (1.0 / req.years) - 1.0) * 100.0
            if total_contributed > 0 and final_p50 > 0
            else 0.0
        )

        # Backtest on real aligned historical VN market prices (supports N custom assets)
        backtest_init = initial_invest_base if initial_invest_base > 0 else 50_000_000.0
        backtest = run_historical_backtest_multi(
            asset_specs=backtest_specs,
            savings_rate_annual=mu_bench_sav,
            initial_capital=backtest_init,
            monthly_dca=monthly_dca_f,
            annual_rebalance=req.annual_rebalance,
        )

        milestone = None
        if req.target_net_worth is not None:
            months_saved = (
                cash_hit_m - strategy_hit_m
                if cash_hit_m is not None and strategy_hit_m is not None
                else None
            )
            milestone = MilestoneEstimate(
                target_net_worth=req.target_net_worth,
                strategy_p50_month=strategy_hit_m,
                strategy_p50_date=(today + relativedelta(months=strategy_hit_m)) if strategy_hit_m is not None else None,
                cash_only_month=cash_hit_m,
                cash_only_date=(today + relativedelta(months=cash_hit_m)) if cash_hit_m is not None else None,
                months_saved=months_saved,
            )

        return SimulationResponse(
            currency=base_currency,
            strategy=req.strategy,
            weights=weights_obj,
            annual_rebalance=req.annual_rebalance,
            n_simulations=req.n_simulations,
            years=req.years,
            starting_liquid_cash=_qm(liquid_cash),
            starting_existing_portfolio=_qm(existing_portfolio),
            starting_lending_receivable=_qm(lending_receivable),
            starting_debt_total=_qm(total_debt),
            starting_net_worth=starting_net_worth,
            initial_investment_base=_qm(initial_invest_base),
            monthly_dca=_qm(monthly_dca_f),
            assumptions=assumptions,
            total_contributed=_qm(total_contributed),
            final_p10=_qm(mc["p10"][-1]),
            final_p50=_qm(final_p50),
            final_p90=_qm(mc["p90"][-1]),
            final_savings_benchmark=_qm(mc["savings_benchmark"][-1]),
            total_return_p50_amount=_qm(ret_p50_amt),
            total_return_p50_pct=round(ret_p50_pct, 2),
            cagr_p50_pct=round(cagr_p50, 2),
            median_max_drawdown_pct=mc["median_max_drawdown_pct"],
            win_rate_vs_savings_pct=mc["win_rate_vs_savings_pct"],
            win_rate_vs_cash_pct=mc["win_rate_vs_cash_pct"],
            timeline=timeline,
            backtest=backtest,
            milestone=milestone,
        )
