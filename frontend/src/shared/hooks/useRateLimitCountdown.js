import { useCallback, useEffect, useState } from "react";
import { getCurrentLang } from "@/shared/i18n/i18nContext";

export function formatCooldownDuration(seconds) {
  const isEn = getCurrentLang() === "en";
  if (seconds >= 60) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (isEn) {
      return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    }
    return secs > 0 ? `${mins} phút ${secs} giây` : `${mins} phút`;
  }
  return isEn ? `${seconds}s` : `${seconds} giây`;
}

/**
 * Quản lý đếm ngược khi nhận HTTP 429 (Too Many Requests) kèm Retry-After.
 */
export function useRateLimitCountdown(defaultRetrySeconds = 60) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const startFromError = useCallback(
    (err) => {
      if (err?.status !== 429) return false;
      const waitSec =
        Number.isFinite(err.retryAfter) && err.retryAfter > 0
          ? Math.ceil(err.retryAfter)
          : defaultRetrySeconds;
      setSecondsLeft(waitSec);
      return true;
    },
    [defaultRetrySeconds]
  );

  const clearCooldown = useCallback(() => {
    setSecondsLeft(0);
  }, []);

  const isCoolingDown = secondsLeft > 0;
  const cooldownMessage = isCoolingDown
    ? getCurrentLang() === "en"
      ? `Too many attempts. Please wait ${formatCooldownDuration(secondsLeft)} and try again.`
      : `Bạn đã thao tác quá số lần cho phép. Vui lòng chờ ${formatCooldownDuration(secondsLeft)} rồi thử lại.`
    : "";

  return {
    secondsLeft,
    isCoolingDown,
    cooldownMessage,
    startFromError,
    clearCooldown,
  };
}
