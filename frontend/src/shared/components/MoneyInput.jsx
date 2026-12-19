import { forwardRef, useId, useRef } from "react";
import { AlertCircle } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

const MAX_INTEGER_DIGITS = 14;

/**
 * Appends `zeros` (e.g. "000") to a numeric string cleanly:
 * - "" or "0" -> "1" + zeros (e.g. "1000")
 * - "3" + "000" -> "3000"
 * - "1.5" + "000" -> "1500"
 * - "-3" + "000" -> "-3000"
 */
function appendZeros(rawValue, zeros) {
  const str = String(rawValue ?? "").trim();
  if (!str || str === "0" || str === "-0") {
    return `1${zeros}`;
  }

  const isNeg = str.startsWith("-");
  const unsigned = isNeg ? str.slice(1) : str;

  if (unsigned.includes(".")) {
    const num = Number(unsigned);
    if (!Number.isFinite(num)) return str;
    const factor = 10 ** zeros.length;
    const scaled = Math.round(num * factor * 100) / 100;
    const scaledStr = String(scaled);
    if (scaledStr.replace(/\..*/, "").length > MAX_INTEGER_DIGITS) return str;
    return isNeg ? `-${scaledStr}` : scaledStr;
  }

  const digitsOnly = unsigned.replace(/\D/g, "");
  if (!digitsOnly || digitsOnly === "0") {
    return isNeg ? `-1${zeros}` : `1${zeros}`;
  }
  if (digitsOnly.length + zeros.length > MAX_INTEGER_DIGITS) {
    return str;
  }
  return `${isNeg ? "-" : ""}${digitsOnly}${zeros}`;
}

function sanitizeMoneyInput(raw, allowNegative) {
  let s = String(raw ?? "").replace(/,/g, ".");
  let prefix = "";
  if (allowNegative && s.startsWith("-")) {
    prefix = "-";
    s = s.slice(1);
  }
  // Keep digits and at most one decimal dot
  s = s.replace(/[^0-9.]/g, "");
  const dotIdx = s.indexOf(".");
  if (dotIdx !== -1) {
    s = s.slice(0, dotIdx + 1) + s.slice(dotIdx + 1).replace(/\./g, "");
  }
  return prefix + s;
}

function formatPreview(rawValue, currency, lang) {
  const str = String(rawValue ?? "").trim();
  if (!str || str === "-" || str === ".") return null;
  const num = Number(str);
  if (!Number.isFinite(num) || num === 0) return null;
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const cur = String(currency || "VND").toUpperCase();
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: cur === "VND" ? 0 : 2,
  }).format(num);
  return cur === "VND" ? `${formatted}\u00A0₫` : `${formatted}\u00A0${cur}`;
}

/**
 * Reusable MoneyInput with quick-zero buttons (+00, +000, +0000, +000.000),
 * keyboard shortcuts (press `k` for +000, `m` for +000000), and live formatted preview.
 */
const MoneyInput = forwardRef(function MoneyInput(
  {
    label,
    hint,
    error,
    id,
    name,
    value = "",
    onChange,
    currency = "VND",
    allowNegative = false,
    compact = false,
    disabled = false,
    placeholder = "0",
    className = "",
    containerClassName = "mb-4",
    required,
    ...rest
  },
  ref
) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const innerRef = useRef(null);

  function setRefs(node) {
    innerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }

  function emitChange(nextVal) {
    if (!onChange) return;
    onChange({
      target: {
        name: name ?? "",
        id: inputId,
        value: nextVal,
      },
      currentTarget: {
        name: name ?? "",
        id: inputId,
        value: nextVal,
      },
    });
  }

  function handleInputChange(e) {
    const cleaned = sanitizeMoneyInput(e.target.value, allowNegative);
    emitChange(cleaned);
  }

  function handleAppendZeros(zeros) {
    if (disabled) return;
    const nextVal = appendZeros(value, zeros);
    emitChange(nextVal);
    innerRef.current?.focus();
  }

  function handleKeyDown(e) {
    if (disabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "k") {
      e.preventDefault();
      handleAppendZeros("000");
    } else if (key === "m") {
      e.preventDefault();
      handleAppendZeros("000000");
    }
  }

  const preview = formatPreview(value, currency, lang);
  const zeroButtons = compact
    ? [
        { zeros: "000", label: "000", primary: true },
        { zeros: "000000", label: "000.000", primary: false },
      ]
    : [
        { zeros: "00", label: "00", primary: false },
        { zeros: "000", label: "000", primary: true },
        { zeros: "0000", label: "0000", primary: false },
        { zeros: "000000", label: "000.000", primary: false },
      ];

  const inputProps = Object.fromEntries(
    Object.entries(rest).filter(
      ([k]) => k !== "type" && k !== "step" && k !== "min" && k !== "max"
    )
  );

  return (
    <div className={[containerClassName, "flex flex-col gap-1.5"].filter(Boolean).join(" ")}>
      {label && (
        <label
          htmlFor={inputId}
          className={
            compact
              ? "text-xs font-medium text-ink-secondary"
              : "text-[13px] font-medium text-ink-primary"
          }
        >
          {label}
        </label>
      )}

      <input
        ref={setRefs}
        id={inputId}
        name={name}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        className={[
          compact ? "h-9 rounded-[10px] px-3 text-[13px]" : "h-11 rounded-[12px] px-3.5 text-sm",
          "w-full border bg-surface-2 font-mono font-medium text-ink-primary tabular-nums",
          "transition-[background-color,border-color,box-shadow] duration-150",
          "placeholder:font-sans placeholder:text-ink-muted",
          "focus:bg-surface-1 focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand/20",
          "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted",
          error
            ? "border-danger bg-danger-bg/30 focus:border-danger focus:ring-danger/20"
            : "border-border hover:border-border-strong",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        {...inputProps}
      />

      {/* Quick zero buttons + live formatted preview */}
      {!disabled && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={isEn ? "Quick zero buttons" : "Nút thêm nhanh số 0"}>
            {zeroButtons.map((btn) => (
              <button
                key={btn.zeros}
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleAppendZeros(btn.zeros)}
                title={
                  isEn
                    ? `Multiply/append ${btn.label} zeros (${btn.zeros === "000" ? "shortcut: K" : btn.zeros === "000000" ? "shortcut: M" : "click"})`
                    : `Thêm nhanh ${btn.zeros.length} số 0 (nhân nhanh${btn.zeros === "000" ? " · phím K" : btn.zeros === "000000" ? " · phím M" : ""})`
                }
                aria-label={
                  isEn
                    ? `Add ${btn.zeros.length} zeros`
                    : `Thêm ${btn.zeros.length} số 0`
                }
                className={[
                  "cursor-pointer rounded-[7px] border font-mono font-semibold tabular-nums transition-all duration-100 active:scale-95",
                  compact ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-xs",
                  btn.primary
                    ? "border-brand-border bg-brand-soft text-brand hover:bg-brand-100"
                    : "border-border bg-surface-2 text-ink-secondary hover:border-border-strong hover:bg-surface-hover hover:text-ink-primary",
                ].join(" ")}
              >
                +{btn.label}
              </button>
            ))}
          </div>

          {preview && (
            <span className="font-mono text-xs font-semibold text-brand tabular-nums">
              = {preview}
            </span>
          )}
        </div>
      )}

      {hint && !error && (
        <small id={hintId} className="text-xs text-ink-muted">
          {hint}
        </small>
      )}
      {error && (
        <small
          id={errorId}
          role="alert"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-danger"
        >
          <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{error}</span>
        </small>
      )}
    </div>
  );
});

export default MoneyInput;
