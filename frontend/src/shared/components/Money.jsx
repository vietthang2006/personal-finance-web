import { useEffect, useRef, useState } from "react";
import {
  isBalanceHidden,
  useBalancePrivacy,
} from "@/shared/context/BalancePrivacyContext";
import { useI18n } from "@/shared/i18n/i18nContext";

function useCountUp(target, enabled) {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      prevRef.current = target;
      return undefined;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced || !Number.isFinite(target)) {
      prevRef.current = target;
      return undefined;
    }

    const from = Number.isFinite(prevRef.current) ? prevRef.current : 0;
    const diff = target - from;
    if (Math.abs(diff) < 0.01) {
      prevRef.current = target;
      return undefined;
    }

    let rafId = 0;
    const duration = 520;
    const start = performance.now();

    function step(now) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - (1 - t) ** 3;
      setDisplay(from + diff * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = target;
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, enabled]);

  return enabled ? display : target;
}

/**
 * Unified <Money> component:
 * - Big tabular integer, smaller muted currency symbol (₫) with non-breaking space
 * - Optional colored +/- sign
 * - Optional smooth count-up animation (respects prefers-reduced-motion)
 * - Global privacy blur toggle (Shift+B)
 */
export default function Money({
  value,
  currency = "VND",
  showSign = false,
  signedColor = false,
  animate = false,
  approx = false,
  className = "",
  symbolClassName = "",
}) {
  const { lang, balanceHidden } = useI18n();
  const { hidden } = useBalancePrivacy();
  const isHidden = Boolean(hidden || balanceHidden || isBalanceHidden());
  const num = Number(value ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const animatedVal = useCountUp(safeNum, animate);

  const locale = lang === "en" ? "en-US" : "vi-VN";
  const cur = String(currency || "VND").toUpperCase();
  const isVnd = cur === "VND";
  const absVal = Math.abs(animatedVal);

  const formattedNum = new Intl.NumberFormat(locale, {
    minimumFractionDigits: isVnd ? 0 : 2,
    maximumFractionDigits: isVnd ? 0 : 2,
  }).format(absVal);

  const sign =
    safeNum < 0 ? "−" : showSign && safeNum > 0 ? "+" : "";

  const signTone = signedColor
    ? safeNum > 0
      ? "text-income"
      : safeNum < 0
        ? "text-expense"
        : "text-ink-primary"
    : "";

  const symbol = isVnd ? "₫" : cur;

  if (isHidden) {
    return (
      <span
        data-numeric="true"
        className={[
          "inline-flex items-baseline font-num tabular-nums tracking-[0.06em]",
          signTone,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label={lang === "en" ? "Hidden balance" : "Số dư đang ẩn"}
      >
        <span>******</span>
        <span
          className={[
            "ml-1 text-[0.72em] font-medium tracking-normal opacity-70",
            symbolClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {"\u00A0"}
          {symbol}
        </span>
      </span>
    );
  }

  return (
    <span
      data-numeric="true"
      className={[
        "inline-flex items-baseline font-num tabular-nums",
        signTone,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {approx && <span className="mr-1 opacity-70">≈</span>}
      {sign && <span className="mr-0.5">{sign}</span>}
      <span>{formattedNum}</span>
      <span
        className={[
          "ml-1 text-[0.72em] font-medium opacity-70",
          symbolClassName,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {"\u00A0"}
        {symbol}
      </span>
    </span>
  );
}
