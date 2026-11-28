import { Button } from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { ACCOUNT_KIND_MAP } from "../constants";

export default function AccountCard({
  account,
  defaultCurrency = "VND",
  onEdit,
  onDelete,
  onArchiveToggle,
  onViewHistory,
  archivingId,
}) {
  const kindInfo = ACCOUNT_KIND_MAP[account.kind] ?? {
    label: account.kind,
    badgeClass: "border-border bg-surface-subtle text-ink-secondary",
  };

  const isCreditCard = account.kind === "credit_card";
  const currentNum = Number(account.current_balance);
  const isNegative = currentNum < 0;
  const showBase =
    account.currency_code !== defaultCurrency &&
    account.balance_base !== null &&
    account.balance_base !== undefined;

  const isArchivingThis = archivingId === account.id;

  return (
    <article
      className={[
        "flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong",
        account.is_archived ? "opacity-75" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${kindInfo.badgeClass}`}
              >
                {kindInfo.label}
              </span>
              {account.is_archived && (
                <span className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
                  Đã lưu trữ
                </span>
              )}
            </div>
            <h3 className="mt-2.5 truncate text-base font-semibold tracking-tight text-ink-primary">
              {account.name}
            </h3>
            {account.bank_name && (
              <p className="mt-0.5 truncate text-xs text-ink-secondary">
                {account.bank_name}
              </p>
            )}
          </div>

          <span className="shrink-0 rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary">
            {account.currency_code}
          </span>
        </div>

        <div className="mt-5">
          <p className="text-xs text-ink-secondary">
            {isCreditCard ? "Số dư / Dư nợ hiện tại" : "Số dư hiện tại"}
          </p>
          <p
            className={[
              "mt-1 text-2xl font-semibold tracking-tight tabular-nums",
              isNegative ? "text-expense" : "text-ink-primary",
            ].join(" ")}
          >
            {formatMoney(account.current_balance, account.currency_code)}
          </p>
          {showBase && (
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              ≈ {formatMoney(account.balance_base, defaultCurrency)}
            </p>
          )}
          {account.currency_code !== defaultCurrency &&
            (account.balance_base === null || account.balance_base === undefined) && (
              <p className="mt-1 text-xs text-warning">
                Chưa có tỷ giá quy đổi sang {defaultCurrency}
              </p>
            )}
        </div>

        {isCreditCard && (
          <div className="mt-4 space-y-1.5 rounded-lg border border-border bg-surface-subtle px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-secondary">Hạn mức tín dụng</span>
              <span className="font-medium text-ink-primary tabular-nums">
                {formatMoney(account.credit_limit, account.currency_code)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-secondary">Sao kê / Đến hạn</span>
              <span className="font-medium text-ink-primary tabular-nums">
                Ngày {account.billing_day} / Ngày {account.due_day}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-border pt-3.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onViewHistory(account)}
        >
          Lịch sử
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onEdit(account)}>
          Sửa
        </Button>
        <Button
          variant="secondary"
          size="sm"
          loading={isArchivingThis}
          onClick={() => onArchiveToggle(account)}
        >
          {account.is_archived ? "Khôi phục" : "Lưu trữ"}
        </Button>
        <Button
          variant="danger-subtle"
          size="sm"
          className="ml-auto"
          onClick={() => onDelete(account)}
        >
          Xóa
        </Button>
      </div>
    </article>
  );
}
