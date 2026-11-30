from collections import OrderedDict, deque
import ipaddress
import math
import threading
import time
from typing import Any

from fastapi import HTTPException, status

from app.core.config import settings


def _is_trusted_proxy(host: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(host)
    except ValueError:
        return False

    for entry in settings.trusted_proxies:
        cleaned = entry.strip()
        if not cleaned:
            continue
        try:
            if "/" in cleaned:
                if ip_obj in ipaddress.ip_network(cleaned, strict=False):
                    return True
            elif ip_obj == ipaddress.ip_address(cleaned):
                return True
        except ValueError:
            continue
    return False


def _parse_valid_ip(candidate: str) -> str | None:
    cleaned = candidate.strip()
    if not cleaned:
        return None
    try:
        return str(ipaddress.ip_address(cleaned))
    except ValueError:
        return None


def extract_client_ip(request: Any) -> str | None:
    """
    Extracts client IP safely. Only trusts X-Forwarded-For / X-Real-IP headers
    when the direct socket peer belongs to settings.trusted_proxies.
    """
    client = getattr(request, "client", None)
    direct_host = getattr(client, "host", None) if client is not None else None
    if not direct_host:
        return None

    direct_ip = _parse_valid_ip(str(direct_host))
    if direct_ip is None:
        return None

    headers = getattr(request, "headers", None) or {}
    if _is_trusted_proxy(direct_ip):
        xff = headers.get("x-forwarded-for") or headers.get("X-Forwarded-For")
        if isinstance(xff, str) and xff.strip():
            first_hop = _parse_valid_ip(xff.split(",")[0])
            if first_hop is not None:
                return first_hop

        x_real_ip = headers.get("x-real-ip") or headers.get("X-Real-IP")
        if isinstance(x_real_ip, str) and x_real_ip.strip():
            real_ip = _parse_valid_ip(x_real_ip)
            if real_ip is not None:
                return real_ip

    return direct_ip


class SlidingWindowRateLimiter:
    """
    Thread-safe, memory-bounded sliding window rate limiter and temporary lockout cache.
    Uses monotonic clock and LRU eviction to prevent OOM under key-churn attacks.
    """

    def __init__(self, max_keys: int = 10_000) -> None:
        if max_keys <= 0:
            raise ValueError("max_keys must be positive")
        self._max_keys = max_keys
        self._lock = threading.Lock()
        self._buckets: OrderedDict[str, deque[float]] = OrderedDict()
        self._lockouts: OrderedDict[str, float] = OrderedDict()

    def check(self, key: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds

        with self._lock:
            bucket = self._buckets.get(key)
            if bucket is not None:
                while bucket and bucket[0] <= cutoff:
                    bucket.popleft()
                if not bucket:
                    del self._buckets[key]
                    bucket = None

            if bucket is not None and len(bucket) >= max_requests:
                self._buckets.move_to_end(key)
                retry_after = max(1, math.ceil(bucket[0] + window_seconds - now))
                return False, retry_after

            if bucket is None:
                if len(self._buckets) >= self._max_keys:
                    self._evict_buckets_locked(now, window_seconds)
                bucket = deque()
                self._buckets[key] = bucket
            else:
                self._buckets.move_to_end(key)

            bucket.append(now)
            return True, 0

    def set_lockout(self, key: str, duration_seconds: int) -> None:
        until = time.monotonic() + duration_seconds
        with self._lock:
            if key not in self._lockouts and len(self._lockouts) >= self._max_keys:
                self._evict_lockouts_locked(time.monotonic())
            self._lockouts[key] = until
            self._lockouts.move_to_end(key)

    def is_locked_out(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            until = self._lockouts.get(key)
            if until is None:
                return False
            if until <= now:
                del self._lockouts[key]
                return False
            self._lockouts.move_to_end(key)
            return True

    def clear_lockout(self, key: str) -> None:
        with self._lock:
            self._lockouts.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
            self._lockouts.clear()

    def bucket_count(self) -> int:
        with self._lock:
            return len(self._buckets)

    def _evict_buckets_locked(self, now: float, reference_window: int) -> None:
        expired_keys = [
            k for k, dq in self._buckets.items() if not dq or dq[-1] <= now - reference_window
        ]
        for k in expired_keys:
            del self._buckets[k]
        while len(self._buckets) >= self._max_keys:
            self._buckets.popitem(last=False)

    def _evict_lockouts_locked(self, now: float) -> None:
        expired = [k for k, until in self._lockouts.items() if until <= now]
        for k in expired:
            del self._lockouts[k]
        while len(self._lockouts) >= self._max_keys:
            self._lockouts.popitem(last=False)


rate_limiter = SlidingWindowRateLimiter(max_keys=10_000)


def enforce_rate_limit(
    key: str,
    *,
    max_requests: int,
    window_seconds: int,
) -> None:
    if not settings.rate_limit_enabled:
        return
    allowed, retry_after = rate_limiter.check(key, max_requests, window_seconds)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again later.",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Remaining": "0",
            },
        )
