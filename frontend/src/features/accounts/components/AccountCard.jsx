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
import { formatMoney } from "@/shared/lib/formatMoney";
import { ACCOUNT_KIND_MAP } from "../constants";

const CARD_THEMES = {
  cash: {
    icon: Banknote,
    dark: false,
    background:
      "radial-gradient(circle at 92% 14%, rgb(255 255 255 / 0.55) 0%, transparent 44%), linear-gradient(135deg, #D3EDDC 0%, #B8E4C9 100%)",
    pillClass: "bg-white/75 text-income",
    mutedClass: "text-ink-secondary",
    balanceClass: "text-ink-primary",
    actionBtnClass: "bg-white/75 text-ink-primary hover:bg-white",
    dividerClass: "border-ink-primary/10",
  },
  bank: {
    icon: Building2,
    dark: true,
    background:
      "radial-gradient(circle at 90% 12%, rgb(255 255 255 / 0.24) 0%, transparent 46%), linear-gradient(135deg, #7462F0 0%, #5644D2 100%)",
    pillClass: "bg-white/18 text-white",
    mutedClass: "text-white/80",
    balanceClass: "text-white",
    actionBtnClass: "bg-white/18 text-white hover:bg-white/28",
    dividerClass: "border-white/15",
  },
  e_wallet: {
    icon: Smartphone,
    dark: true,
    background:
      "radial-gradient(circle at 90% 15%, rgb(255 255 255 / 0.22) 0%, transparent 46%), linear-gradient(135deg, #0284C7 0%, #0369A1 100%)",
    pillClass: "bg-white/18 text-white",
    mutedClass: "text-white/80",
    balanceClass: "text-white",
    actionBtnClass: "bg-white/18 text-white hover:bg-white/28",
    dividerClass: "border-white/15",
  },
  savings: {
    icon: PiggyBank,
    dark: false,
    background:
      "radial-gradient(circle at 92% 14%, rgb(255 255 255 / 0.55) 0%, transparent 44%), linear-gradient(135deg, #E2DEFA 0%, #CFC7F6 100%)",
    pillClass: "bg-white/75 text-brand-700",
    mutedClass: "text-ink-secondary",
    balanceClass: "text-ink-primary",
    actionBtnClass: "bg-white/75 text-ink-primary hover:bg-white",
    dividerClass: "border-ink-primary/10",
  },
  credit_card: {
    icon: CreditCard,
    dark: true,
    background:
      "radial-gradient(circle at 88% 12%, rgb(139 123 242 / 0.38) 0%, transparent 48%), linear-gradient(135deg, #32247A 0%, #1B1547 100%)",
    pillClass: "bg-white/15 text-white",
    mutedClass: "text-white/78",
    balanceClass: "text-white",
    actionBtnClass: "bg-white/15 text-white hover:bg-white/25",
    dividerClass: "border-white/15",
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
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
    ...CARD_THEMES.savings,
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

  return (
    <article
      className={[
        "relative flex min-h-[244px] flex-col justify-between rounded-[24px] p-6 shadow-card",
        account.is_archived ? "opacity-80 saturate-75" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ backgroundImage: theme.background }}
    >
      <div>
        {/* Hàng trên: loại ví, tiền tệ & nút menu */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${theme.pillClass}`}
            >
              <KindIcon className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
              <span>{kindInfo.label}</span>
            </span>

            {account.is_archived && (
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${theme.pillClass}`}>
                Đã lưu trữ
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold ${theme.pillClass}`}
            >
              {account.currency_code}
            </span>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label={`Tùy chọn cho ví ${account.name}`}
                className={`inline-flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${theme.actionBtnClass}`}
              >
                <MoreHorizontal className="size-4.5" strokeWidth={2} aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-2 w-44 rounded-2xl bg-shell p-1.5 shadow-shell"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(account);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-brand-50"
                  >
                    <Pencil className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    <span>Chỉnh sửa</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={isArchivingThis}
                    onClick={() => {
                      setMenuOpen(false);
                      onArchiveToggle(account);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-brand-50 disabled:opacity-50"
                  >
                    {account.is_archived ? (
                      <ArchiveRestore className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Archive className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{account.is_archived ? "Khôi phục" : "Lưu trữ"}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(account);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-danger transition-colors hover:bg-danger-bg"
                  >
                    <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Xóa ví</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tên ví & Ngân hàng */}
        <div className="mt-4">
          <h3
            className={`truncate text-lg font-semibold tracking-[-0.01em] ${theme.balanceClass}`}
          >
            {account.name}
          </h3>
          {account.bank_name && (
            <p className={`mt-0.5 truncate text-xs ${theme.mutedClass}`}>
              {account.bank_name}
            </p>
          )}
        </div>

        {/* Số dư nổi bật */}
        <div className="mt-5">
          <p className={`text-xs font-medium ${theme.mutedClass}`}>
            {isCreditCard ? "Số dư / Dư nợ hiện tại" : "Số dư hiện tại"}
          </p>
          <p
            className={[
              "mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em] tabular-nums",
              !theme.dark && isNegative ? "text-expense" : theme.balanceClass,
            ].join(" ")}
          >
            {formatMoney(account.current_balance, account.currency_code)}
          </p>
          {showBase && (
            <p className={`mt-0.5 text-xs tabular-nums ${theme.mutedClass}`}>
              ≈ {formatMoney(account.balance_base, defaultCurrency)}
            </p>
          )}
          {account.currency_code !== defaultCurrency &&
            (account.balance_base === null || account.balance_base === undefined) && (
              <p
                className={[
                  "mt-1 text-xs font-medium",
                  theme.dark ? "text-amber-200" : "text-warning",
                ].join(" ")}
              >
                Chưa có tỷ giá quy đổi sang {defaultCurrency}
              </p>
            )}
        </div>

        {/* Thanh hạn mức cho thẻ tín dụng */}
        {isCreditCard && (
          <div className="mt-4 space-y-2 rounded-2xl bg-white/12 px-3.5 py-3 text-xs text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="text-white/80">Hạn mức đã dùng</span>
              <span className="font-semibold tabular-nums">
                {usedRatio.toFixed(0)}% /{" "}
                {formatMoney(account.credit_limit, account.currency_code)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={`Hạn mức đã dùng thẻ ${account.name}`}
              aria-valuenow={Math.round(usedRatio)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-full overflow-hidden rounded-full bg-white/20"
            >
              <div
                className={[
                  "h-full rounded-full transition-[width] duration-300",
                  usedRatio >= 85 ? "bg-amber-300" : "bg-white",
                ].join(" ")}
                style={{ width: `${usedRatio}%` }}
              />
            </div>
            <p className="text-[11px] text-white/75 tabular-nums">
              Sao kê ngày {account.billing_day} · Đến hạn ngày {account.due_day}
            </p>
          </div>
        )}
      </div>

      {/* Hành động nhanh dưới thẻ */}
      <div
        className={`mt-5 flex items-center justify-between gap-2 border-t pt-3.5 ${theme.dividerClass}`}
      >
        <button
          type="button"
          onClick={() => onViewHistory(account)}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${theme.actionBtnClass}`}
        >
          <History className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
          <span>Lịch sử & Số dư</span>
        </button>

        {isArchivingThis && (
          <span className={`text-xs ${theme.mutedClass}`}>Đang xử lý…</span>
        )}
      </div>
    </article>
  );
}
