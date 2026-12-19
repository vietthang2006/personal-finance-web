import calendar
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
import re
from zoneinfo import ZoneInfo

from dateutil.relativedelta import relativedelta


MONTH_PATTERN = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")


@dataclass(frozen=True)
class MonthPeriodBounds:
    month_str: str
    year: int
    month: int
    start_date: date
    end_date: date
    prev_start_date: date
    prev_end_date: date
    days_elapsed: int
    days_in_month: int
    days_remaining: int
    is_current_month: bool


def get_user_today(user_timezone: str | None = None, as_of: date | None = None) -> date:
    """Returns today's date in the user's configured timezone, falling back to UTC."""
    if as_of is not None:
        return as_of
    if user_timezone:
        try:
            return datetime.now(ZoneInfo(user_timezone)).date()
        except Exception:
            pass
    return datetime.now(timezone.utc).date()


def parse_month_str(month_str: str) -> tuple[int, int]:
    """Parses a YYYY-MM string into (year, month) or raises ValueError."""
    match = MONTH_PATTERN.match(month_str.strip())
    if not match:
        raise ValueError("month must follow YYYY-MM format")
    return int(match.group(1)), int(match.group(2))


def get_month_bounds(
    today: date,
    month_str: str | None = None,
) -> MonthPeriodBounds:
    """Computes current/past month bounds and fair previous-period comparison bounds.

    - For the current month: start_date = 1st of month, end_date = today (MTD);
      previous period = 1st..min(today.day, prev_last_day) of previous month (fair MTD vs MTD).
    - For a past month: full month vs full previous month.
    - For a future month: raises ValueError.
    """
    if month_str is not None:
        year, month = parse_month_str(month_str)
    else:
        year, month = today.year, today.month

    if (year, month) > (today.year, today.month):
        raise ValueError("Cannot query dashboard overview for a future month")

    days_in_month = calendar.monthrange(year, month)[1]
    start_date = date(year, month, 1)
    is_current_month = (year == today.year and month == today.month)

    if is_current_month:
        end_date = today
        days_elapsed = today.day
        # Remaining days inclusive of today so daily_safe_to_spend covers today through end of month
        days_remaining = max(1, days_in_month - today.day + 1)
    else:
        end_date = date(year, month, days_in_month)
        days_elapsed = days_in_month
        days_remaining = 0

    prev_month_first = start_date - relativedelta(months=1)
    prev_days_in_month = calendar.monthrange(prev_month_first.year, prev_month_first.month)[1]
    prev_start_date = prev_month_first
    if is_current_month:
        prev_end_date = date(
            prev_month_first.year,
            prev_month_first.month,
            min(today.day, prev_days_in_month),
        )
    else:
        prev_end_date = date(prev_month_first.year, prev_month_first.month, prev_days_in_month)

    return MonthPeriodBounds(
        month_str=f"{year:04d}-{month:02d}",
        year=year,
        month=month,
        start_date=start_date,
        end_date=end_date,
        prev_start_date=prev_start_date,
        prev_end_date=prev_end_date,
        days_elapsed=days_elapsed,
        days_in_month=days_in_month,
        days_remaining=days_remaining,
        is_current_month=is_current_month,
    )


def get_previous_custom_period(from_date: date, to_date: date) -> tuple[date, date]:
    """Returns an immediately preceding date window with identical length in days."""
    span_days = (to_date - from_date).days + 1
    prev_end = from_date - timedelta(days=1)
    prev_start = prev_end - timedelta(days=span_days - 1)
    return prev_start, prev_end


def compute_next_cycle_date(today: date, day_of_month: int) -> date:
    """Computes the next occurrence of a monthly day (1..28) on or after `today`."""
    clamped_day = max(1, min(28, day_of_month))
    if today.day <= clamped_day:
        return date(today.year, today.month, clamped_day)
    next_month = date(today.year, today.month, 1) + relativedelta(months=1)
    return date(next_month.year, next_month.month, clamped_day)


def list_recent_month_windows(today: date, months: int) -> list[tuple[str, date, date]]:
    """Returns `months` chronological (YYYY-MM, start_date, end_date) tuples ending at `today`."""
    first_of_current = date(today.year, today.month, 1)
    windows: list[tuple[str, date, date]] = []
    for offset in range(months - 1, -1, -1):
        month_start = first_of_current - relativedelta(months=offset)
        last_day = calendar.monthrange(month_start.year, month_start.month)[1]
        if offset == 0:
            month_end = today
        else:
            month_end = date(month_start.year, month_start.month, last_day)
        windows.append((f"{month_start.year:04d}-{month_start.month:02d}", month_start, month_end))
    return windows
