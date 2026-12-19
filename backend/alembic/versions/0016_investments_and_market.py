"""Add Vietnamese market catalog, price history, investment holdings, and trades tables.

Revision ID: 0016_investments_and_market
Revises: 0015_loans_lending_update
Create Date: 2026-12-19
"""

import math
import uuid
from datetime import date, timedelta
from decimal import Decimal

import sqlalchemy as sa
from alembic import op


revision = "0016_investments_and_market"
down_revision = "0015_loans_lending_update"
branch_labels = None
depends_on = None


# (symbol, name, asset_class, unit, buy_price, sell_price, annual_rate, term_months, mu, sigma, source)
VN_MARKET_SEED = (
    # Gold (VND per chỉ = 3.75g)
    ("SJC", "Vàng miếng SJC", "gold", "chỉ", 8400000, 8600000, None, None, 0.0850, 0.1450, "seed_baseline"),
    ("NHAN_9999", "Vàng nhẫn tròn trơn 9999", "gold", "chỉ", 8280000, 8450000, None, None, 0.0920, 0.1400, "seed_baseline"),
    # Representative VN Stocks & ETFs / Open-end Funds (VND per share/unit)
    ("FPT", "CTCP FPT", "stock", "cp", 132000, 132000, None, None, 0.1800, 0.2500, "seed_baseline"),
    ("VCB", "Ngân hàng Vietcombank", "stock", "cp", 93000, 93000, None, None, 0.1150, 0.2000, "seed_baseline"),
    ("ACB", "Ngân hàng ACB", "stock", "cp", 25400, 25400, None, None, 0.1300, 0.2200, "seed_baseline"),
    ("MBB", "Ngân hàng MB Bank", "stock", "cp", 24800, 24800, None, None, 0.1400, 0.2400, "seed_baseline"),
    ("TCB", "Ngân hàng Techcombank", "stock", "cp", 24200, 24200, None, None, 0.1450, 0.2600, "seed_baseline"),
    ("HPG", "CTCP Tập đoàn Hòa Phát", "stock", "cp", 27100, 27100, None, None, 0.1350, 0.3000, "seed_baseline"),
    ("VNM", "CTCP Sữa Việt Nam (Vinamilk)", "stock", "cp", 65000, 65000, None, None, 0.0750, 0.1750, "seed_baseline"),
    ("MWG", "CTCP Đầu tư Thế Giới Di Động", "stock", "cp", 62500, 62500, None, None, 0.1400, 0.3200, "seed_baseline"),
    ("SSI", "CTCP Chứng khoán SSI", "stock", "cp", 26800, 26800, None, None, 0.1500, 0.3400, "seed_baseline"),
    ("GAS", "Tổng Công ty Khí Việt Nam", "stock", "cp", 69500, 69500, None, None, 0.0850, 0.1950, "seed_baseline"),
    ("E1VFVN30", "Quỹ ETF VFMVN30", "fund", "ccq", 23500, 23500, None, None, 0.1250, 0.2100, "seed_baseline"),
    ("FUEVFVND", "Quỹ ETF VFMVN Diamond", "fund", "ccq", 33200, 33200, None, None, 0.1400, 0.2200, "seed_baseline"),
    ("DCDS", "Quỹ mở Dragon Capital DCDS", "fund", "ccq", 78500, 78500, None, None, 0.1350, 0.1900, "seed_baseline"),
    ("VESAF", "Quỹ mở VinaCapital VESAF", "fund", "ccq", 31400, 31400, None, None, 0.1450, 0.2000, "seed_baseline"),
    # Reference Bank Savings Deposit Rates (% per year)
    ("VCB_12M", "Tiết kiệm Vietcombank 12 tháng", "bank_rate", "năm", None, None, 4.7000, 12, 0.0470, 0.0050, "seed_baseline"),
    ("BIDV_12M", "Tiết kiệm BIDV 12 tháng", "bank_rate", "năm", None, None, 4.7000, 12, 0.0470, 0.0050, "seed_baseline"),
    ("CTG_12M", "Tiết kiệm VietinBank 12 tháng", "bank_rate", "năm", None, None, 4.7000, 12, 0.0470, 0.0050, "seed_baseline"),
    ("AGB_12M", "Tiết kiệm Agribank 12 tháng", "bank_rate", "năm", None, None, 4.8000, 12, 0.0480, 0.0050, "seed_baseline"),
    ("TCB_12M", "Tiết kiệm Techcombank 12 tháng", "bank_rate", "năm", None, None, 5.2000, 12, 0.0520, 0.0050, "seed_baseline"),
    ("MBB_12M", "Tiết kiệm MB Bank 12 tháng", "bank_rate", "năm", None, None, 5.3000, 12, 0.0530, 0.0050, "seed_baseline"),
    ("ACB_12M", "Tiết kiệm ACB 12 tháng", "bank_rate", "năm", None, None, 5.1000, 12, 0.0510, 0.0050, "seed_baseline"),
    ("VPB_12M", "Tiết kiệm VPBank 12 tháng", "bank_rate", "năm", None, None, 5.5000, 12, 0.0550, 0.0050, "seed_baseline"),
    ("VCB_6M", "Tiết kiệm Vietcombank 6 tháng", "bank_rate", "năm", None, None, 3.0000, 6, 0.0300, 0.0050, "seed_baseline"),
    ("TCB_6M", "Tiết kiệm Techcombank 6 tháng", "bank_rate", "năm", None, None, 4.1000, 6, 0.0410, 0.0050, "seed_baseline"),
)


def _generate_baseline_series(end_price: float, mu: float, sigma: float, symbol: str, months: int = 24) -> list[tuple[date, Decimal]]:
    """Deterministic realistic monthly price path ending at end_price for offline chart & backtest."""
    end_dt = date(2026, 12, 1)
    # Deterministic pseudo-noise seeded by symbol hash
    phase = sum(ord(c) for c in symbol) % 17
    prices_rev = [end_price]
    dt = 1.0 / 12.0
    cur = end_price
    for i in range(1, months):
        # Smooth deterministic oscillation around drift mu
        shock = math.sin(i * 0.85 + phase) * 0.65 + math.cos(i * 1.45 - phase * 0.5) * 0.35
        monthly_log_ret = (mu - 0.5 * sigma * sigma) * dt + sigma * math.sqrt(dt) * shock * 0.75
        cur = cur / math.exp(monthly_log_ret)
        prices_rev.append(max(cur, 100.0))

    points: list[tuple[date, Decimal]] = []
    y, m = end_dt.year, end_dt.month
    for idx, price_val in enumerate(prices_rev):
        total_m = (y * 12 + (m - 1)) - idx
        py, pm = divmod(total_m, 12)
        pdate = date(py, pm + 1, 1)
        points.append((pdate, Decimal(str(round(price_val, 0)))))
    points.reverse()
    return points


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS market_catalog (
            id UUID PRIMARY KEY,
            symbol VARCHAR(30) NOT NULL UNIQUE,
            name VARCHAR(120) NOT NULL,
            asset_class VARCHAR(20) NOT NULL CHECK (asset_class IN ('gold', 'stock', 'fund', 'bank_rate')),
            unit VARCHAR(30) NOT NULL,
            currency_code VARCHAR(3) NOT NULL DEFAULT 'VND' REFERENCES currencies(code) ON DELETE RESTRICT,
            buy_price NUMERIC(18, 2) NULL,
            sell_price NUMERIC(18, 2) NULL,
            annual_rate NUMERIC(8, 4) NULL,
            term_months INTEGER NULL,
            expected_return_annual NUMERIC(8, 4) NOT NULL DEFAULT 0,
            volatility_annual NUMERIC(8, 4) NOT NULL DEFAULT 0,
            source VARCHAR(40) NOT NULL DEFAULT 'seed_baseline',
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS market_price_history (
            catalog_id UUID NOT NULL REFERENCES market_catalog(id) ON DELETE CASCADE,
            price_date DATE NOT NULL,
            price NUMERIC(18, 2) NOT NULL CHECK (price > 0),
            PRIMARY KEY (catalog_id, price_date)
        );
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS investment_holdings (
            id UUID PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            catalog_id UUID NULL REFERENCES market_catalog(id) ON DELETE SET NULL,
            asset_type VARCHAR(20) NOT NULL CHECK (asset_type IN ('term_deposit', 'gold', 'stock', 'fund')),
            symbol VARCHAR(30) NULL,
            name VARCHAR(120) NOT NULL,
            unit VARCHAR(30) NOT NULL DEFAULT 'đơn vị',
            currency_code VARCHAR(3) NOT NULL DEFAULT 'VND' REFERENCES currencies(code) ON DELETE RESTRICT,
            quantity NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
            avg_cost NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (avg_cost >= 0),
            manual_price NUMERIC(18, 2) NULL CHECK (manual_price IS NULL OR manual_price >= 0),
            interest_rate NUMERIC(8, 4) NULL CHECK (interest_rate IS NULL OR interest_rate >= 0),
            term_months INTEGER NULL CHECK (term_months IS NULL OR term_months > 0),
            start_date DATE NULL,
            maturity_date DATE NULL,
            bank_name VARCHAR(120) NULL,
            status VARCHAR(12) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
            note TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """
    )
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_investment_holdings_user_status
        ON investment_holdings (user_id, status, asset_type);
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS investment_trades (
            id UUID PRIMARY KEY,
            holding_id UUID NOT NULL REFERENCES investment_holdings(id) ON DELETE CASCADE,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            side VARCHAR(12) NOT NULL CHECK (side IN ('buy', 'sell', 'settle')),
            quantity NUMERIC(18, 4) NOT NULL CHECK (quantity > 0),
            unit_price NUMERIC(18, 2) NOT NULL CHECK (unit_price >= 0),
            fee NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
            realized_pnl NUMERIC(18, 2) NOT NULL DEFAULT 0,
            trade_date DATE NOT NULL,
            settlement_account_id UUID NULL REFERENCES accounts(id) ON DELETE RESTRICT,
            capital_tx_id UUID NULL REFERENCES transactions(id) ON DELETE SET NULL,
            yield_tx_id UUID NULL REFERENCES transactions(id) ON DELETE SET NULL,
            note TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """
    )
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_investment_trades_holding_date
        ON investment_trades (holding_id, trade_date DESC);
        """
    )

    # Seed VN Market Catalog & 24-month historical baseline (idempotent)
    bind = op.get_bind()
    for (
        symbol, name, asset_class, unit,
        buy_price, sell_price, annual_rate, term_months,
        mu, sigma, source,
    ) in VN_MARKET_SEED:
        existing_id = bind.execute(
            sa.text("SELECT id FROM market_catalog WHERE symbol = :symbol"),
            {"symbol": symbol},
        ).scalar_one_or_none()
        if existing_id is None:
            cat_id = uuid.uuid4()
            bind.execute(
                sa.text(
                    """
                    INSERT INTO market_catalog (
                        id, symbol, name, asset_class, unit, currency_code,
                        buy_price, sell_price, annual_rate, term_months,
                        expected_return_annual, volatility_annual, source
                    ) VALUES (
                        :id, :symbol, :name, :asset_class, :unit, 'VND',
                        :buy_price, :sell_price, :annual_rate, :term_months,
                        :mu, :sigma, :source
                    )
                    """
                ),
                {
                    "id": cat_id,
                    "symbol": symbol,
                    "name": name,
                    "asset_class": asset_class,
                    "unit": unit,
                    "buy_price": buy_price,
                    "sell_price": sell_price,
                    "annual_rate": annual_rate,
                    "term_months": term_months,
                    "mu": mu,
                    "sigma": sigma,
                    "source": source,
                },
            )
            existing_id = cat_id

        if asset_class in ("gold", "stock", "fund") and buy_price is not None:
            series = _generate_baseline_series(float(buy_price), mu, sigma, symbol, months=24)
            for pdate, pval in series:
                bind.execute(
                    sa.text(
                        """
                        INSERT INTO market_price_history (catalog_id, price_date, price)
                        VALUES (:catalog_id, :price_date, :price)
                        ON CONFLICT (catalog_id, price_date) DO NOTHING
                        """
                    ),
                    {"catalog_id": existing_id, "price_date": pdate, "price": pval},
                )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS investment_trades;")
    op.execute("DROP TABLE IF EXISTS investment_holdings;")
    op.execute("DROP TABLE IF EXISTS market_price_history;")
    op.execute("DROP TABLE IF EXISTS market_catalog;")
