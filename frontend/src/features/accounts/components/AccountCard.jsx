import { useEffect, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Banknote,
  Building2,
  CreditCard,
  History,
  MoreHorizontal,
  Pencil,
  PiggyBank,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import { Money, ProgressBar } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { ACCOUNT_KIND_MAP } from "../constants";

const CARD_THEMES = {
  bank: {
    icon: Building2,
    headerBg: "linear-gradient(135deg, #0E2438 0%, #103344 55%, #0D1A2B 100%)",
    badgeText: "text-[#6AA8FF]",
  },
  cash: {
    icon: Banknote,
    headerBg: "linear-gradient(135deg, #0D2922 0%, #103C31 55%, #0B1B18 100%)",
    badgeText: "text-[#2EE6A6]",
  },
  e_wallet: {
    icon: Smartphone,
    headerBg: "linear-gradient(135deg, #211635 0%, #2D1B4E 55%, #151226 100%)",
    badgeText: "text-[#C084FC]",
  },
  savings: {
    icon: PiggyBank,
    headerBg: "linear-gradient(135deg, #0C2B2E 0%, #11434A 55%, #0A1B20 100%)",
    badgeText: "text-[#22C3E6]",
  },
  credit_card: {
    icon: CreditCard,
    headerBg: "linear-gradient(135deg, #231D1A 0%, #33241D 55%, #161314 100%)",
    badgeText: "text-[#FFC24B]",
  },
};

export default function AccountCard({
  account,
  defaultCurrency = "VND",
  onEdit,
  onDelete,
  onArchiveToggle,
  onViewHistory,
  archivingId,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [menuOpen, setMenuOpen] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  const kindInfo = ACCOUNT_KIND_MAP[account.kind] ?? { label: account.kind };
  const theme = CARD_THEMES[account.kind] ?? {
    ...CARD_THEMES.bank,
    icon: Wallet,
  };
  const KindIcon = theme.icon;

  const isCreditCard = account.kind === "credit_card";
  const currentNum = Number(account.current_balance);
  const isNegative = currentNum < 0;
  const showBase =
    account.currency_code !== defaultCurrency &&
    account.balance_base !== null &&
    account.balance_base !== undefined;

  const isArchivingThis = archivingId === account.id;

  const creditLimitNum = Number(account.credit_limit ?? 0);
  const usedDebt = isNegative ? Math.abs(currentNum) : 0;
  const usedRatio =
    isCreditCard && creditLimitNum > 0
      ? Math.min(100, Math.max(0, (usedDebt / creditLimitNum) * 100))
      : 0;

  function handleMouseMove(e) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    if (window.matchMedia?.("(pointer: coarse)")?.matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 4, ry: x * 4 });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0 });
  }

  return (
    <article
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        tilt.rx !== 0 || tilt.ry !== 0
          ? {
              transform: `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
            }
          : undefined
      }
      className={[
        "relative flex min-h-[252px] flex-col justify-between overflow-hidden rounded-[20px] border border-border bg-surface-1 shadow-card transition-[transform,border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-card-hover",
        account.is_archived ? "opacity-75 saturate-75" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Physical-card inspired top plate */}
      <div
        className="relative min-h-[100px] border-b border-white/10 px-5 py-4 text-white"
        style={{ backgroundImage: theme.headerBg }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 15%, rgba(46,230,166,0.22) 0%, transparent 55%)",
          }}
        />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider uppercase ${theme.badgeText}`}
              >
                <KindIcon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>{isEn ? (kindInfo.enLabel ?? kindInfo.label) : kindInfo.label}</span>
              </span>

              {account.is_archived && (
                <span className="rounded-full border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {isEn ? "Archived" : "Đã lưu trữ"}
                </span>
              )}
            </div>

            <h3 className="mt-1.5 truncate text-[17px] font-semibold tracking-[-0.01em] text-white">
              {account.name}
            </h3>
            {account.bank_name && (
              <p className="truncate text-xs text-white/70">{account.bank_name}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-full border border-white/20 bg-black/25 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              {account.currency_code}
            </span>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label={isEn ? `Options for ${account.name}` : `Tùy chọn cho ví ${account.name}`}
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-white/15 bg-white/10 text-white transition-colors hover:border-white/35 hover:bg-white/20"
              >
                <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="glass-panel animate-modal-enter absolute right-0 z-20 mt-2 w-44 rounded-[12px] border border-border-strong p-1 text-ink-primary shadow-shell"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(account);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-surface-hover"
                  >
                    <Pencil className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    <span>{isEn ? "Edit" : "Chỉnh sửa"}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={isArchivingThis}
                    onClick={() => {
                      setMenuOpen(false);
                      onArchiveToggle(account);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-surface-hover disabled:opacity-50"
                  >
                    {account.is_archived ? (
                      <ArchiveRestore className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Archive className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>
                      {account.is_archived
                        ? isEn
                          ? "Restore"
                          : "Khôi phục"
                        : isEn
                          ? "Archive"
                          : "Lưu trữ"}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(account);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-danger transition-colors hover:bg-danger-bg"
                  >
                    <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>{isEn ? "Delete wallet" : "Xóa ví"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Body: Balance & Credit Limit */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            {isCreditCard
              ? isEn
                ? "Current balance / debt"
                : "Số dư / Dư nợ hiện tại"
              : isEn
                ? "Current balance"
                : "Số dư hiện tại"}
          </p>
          <div className="mt-1">
            <Money
              value={account.current_balance}
              currency={account.currency_code}
              className={[
                "text-2xl font-bold leading-tight tracking-[-0.02em]",
                isNegative ? "text-expense" : "text-ink-primary",
              ].join(" ")}
            />
          </div>
          {showBase && (
            <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
              ≈ {formatMoney(account.balance_base, defaultCurrency)}
            </p>
          )}
          {account.currency_code !== defaultCurrency &&
            (account.balance_base === null || account.balance_base === undefined) && (
              <p className="mt-1 text-xs font-medium text-warning">
                {isEn
                  ? `No FX rate to ${defaultCurrency} yet`
                  : `Chưa có tỷ giá quy đổi sang ${defaultCurrency}`}
              </p>
            )}

          {isCreditCard && (
            <div className="mt-4 space-y-2 rounded-[12px] border border-border-soft bg-surface-2 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary">
                  {isEn ? "Credit limit used" : "Hạn mức đã dùng"}
                </span>
                <span className="font-semibold text-ink-primary tabular-nums">
                  {usedRatio.toFixed(0)}% /{" "}
                  {formatMoney(account.credit_limit, account.currency_code)}
                </span>
              </div>
              <ProgressBar
                value={usedRatio}
                status={usedRatio >= 85 ? "danger" : "expense"}
                height="sm"
                ariaLabel={
                  isEn
                    ? `Credit limit used for ${account.name}`
                    : `Hạn mức đã dùng thẻ ${account.name}`
                }
              />
              <p className="text-[11px] text-ink-muted tabular-nums">
                {isEn
                  ? `Statement day ${account.billing_day} · Due day ${account.due_day}`
                  : `Sao kê ngày ${account.billing_day} · Đến hạn ngày ${account.due_day}`}
              </p>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-border-soft pt-3.5">
          <button
            type="button"
            onClick={() => onViewHistory(account)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-border bg-surface-2 px-3 text-xs font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
          >
            <History className="size-3.5 text-brand" strokeWidth={1.9} aria-hidden="true" />
            <span>{isEn ? "History & Balance" : "Lịch sử & Số dư"}</span>
          </button>

          {isArchivingThis && (
            <span className="text-xs text-ink-muted">
              {isEn ? "Processing…" : "Đang xử lý…"}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
