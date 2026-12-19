import {
  Archive,
  ArchiveRestore,
  Banknote,
  Building2,
  CreditCard,
  History,
  Pencil,
  PiggyBank,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import { Money, ProgressBar, RowActionsMenu } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { ACCOUNT_KIND_MAP } from "../constants";

const KIND_STYLE = {
  bank: { icon: Building2, box: "bg-info-soft text-info border-info-border" },
  cash: { icon: Banknote, box: "bg-income-bg text-income border-income-border" },
  e_wallet: { icon: Smartphone, box: "bg-brand-soft text-brand-700 border-brand-border" },
  savings: { icon: PiggyBank, box: "bg-brand-soft text-brand-700 border-brand-border" },
  credit_card: { icon: CreditCard, box: "bg-expense-bg text-expense border-expense-border" },
};

export default function AccountRow({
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
  const kindInfo = ACCOUNT_KIND_MAP[account.kind] ?? { label: account.kind };
  const style = KIND_STYLE[account.kind] ?? { icon: Wallet, box: KIND_STYLE.bank.box };
  const Icon = style.icon;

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
    <div
      className={[
        "flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2/80 sm:px-5",
        account.is_archived ? "opacity-75" : "",
      ].join(" ")}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-[11px] border ${style.box}`}
          aria-hidden="true"
        >
          <Icon className="size-[18px]" strokeWidth={1.85} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-sm font-semibold text-ink-primary">
              {account.name}
            </h4>
            <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
              {account.currency_code}
            </span>
            {account.is_archived && (
              <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                {isEn ? "Archived" : "Đã lưu trữ"}
              </span>
            )}
          </div>

          <p className="mt-0.5 truncate text-xs text-ink-muted">
            {account.bank_name || (isEn ? (kindInfo.enLabel ?? kindInfo.label) : kindInfo.label)}
            {isCreditCard && account.billing_day && account.due_day
              ? isEn
                ? ` · Statement day ${account.billing_day} · Due day ${account.due_day}`
                : ` · Sao kê ngày ${account.billing_day} · Hạn ngày ${account.due_day}`
              : ""}
          </p>

          {isCreditCard && creditLimitNum > 0 && (
            <div className="mt-2 max-w-xs space-y-1">
              <ProgressBar
                value={usedRatio}
                status={usedRatio >= 85 ? "danger" : "expense"}
                height="sm"
                ariaLabel={`${account.name} ${usedRatio.toFixed(0)}%`}
              />
              <p className="text-[11px] text-ink-muted tabular-nums">
                {usedRatio.toFixed(0)}% / {formatMoney(account.credit_limit, account.currency_code)}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className="text-right tabular-nums">
          <Money
            value={account.current_balance}
            currency={account.currency_code}
            className={[
              "text-[15px] font-bold sm:text-base",
              isNegative ? "text-expense" : "text-ink-primary",
            ].join(" ")}
          />
          {showBase && (
            <p className="text-[11px] text-ink-muted">
              ≈ {formatMoney(account.balance_base, defaultCurrency)}
            </p>
          )}
          {account.currency_code !== defaultCurrency &&
            (account.balance_base === null || account.balance_base === undefined) && (
              <p className="text-[11px] font-medium text-warning">
                {isEn ? `No FX to ${defaultCurrency}` : `Chưa có tỷ giá ${defaultCurrency}`}
              </p>
            )}
        </div>

        <button
          type="button"
          onClick={() => onViewHistory(account)}
          title={isEn ? "History & Balance" : "Lịch sử & Số dư"}
          aria-label={isEn ? `View history for ${account.name}` : `Xem lịch sử ${account.name}`}
          className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink-primary sm:inline-flex"
        >
          <History className="size-3.5 text-brand" strokeWidth={1.85} aria-hidden="true" />
          <span>{isEn ? "History" : "Lịch sử"}</span>
        </button>

        <RowActionsMenu
          ariaLabel={isEn ? `Actions for ${account.name}` : `Thao tác cho ${account.name}`}
          items={[
            {
              key: "history",
              label: isEn ? "History & Balance" : "Lịch sử & Số dư",
              icon: History,
              onClick: () => onViewHistory(account),
            },
            {
              key: "edit",
              label: isEn ? "Edit" : "Chỉnh sửa",
              icon: Pencil,
              onClick: () => onEdit(account),
            },
            {
              key: "archive",
              label: account.is_archived
                ? isEn
                  ? "Restore"
                  : "Khôi phục"
                : isEn
                  ? "Archive"
                  : "Lưu trữ",
              icon: account.is_archived ? ArchiveRestore : Archive,
              disabled: isArchivingThis,
              onClick: () => onArchiveToggle(account),
            },
            {
              key: "delete",
              label: isEn ? "Delete wallet" : "Xóa ví",
              icon: Trash2,
              danger: true,
              onClick: () => onDelete(account),
            },
          ]}
        />
      </div>
    </div>
  );
}
