import { memo } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CreditCard } from "lucide-react";
import { Avatar, Badge, Card, ProgressBar } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";

function getDueBadge(daysUntilDue, isEn) {
  if (daysUntilDue === null || daysUntilDue === undefined) return null;
  if (daysUntilDue <= 0) {
    return {
      variant: "danger",
      label: isEn ? "Due today" : "Đến hạn hôm nay",
    };
  }
  if (daysUntilDue === 1) {
    return {
      variant: "danger",
      label: isEn ? "Due tomorrow" : "Còn 1 ngày tới hạn",
    };
  }
  if (daysUntilDue <= 3) {
    return {
      variant: "warning",
      label: isEn ? `Due in ${daysUntilDue} days` : `Còn ${daysUntilDue} ngày tới hạn`,
    };
  }
  return {
    variant: "neutral",
    label: isEn ? `Due in ${daysUntilDue} days` : `Còn ${daysUntilDue} ngày tới hạn`,
  };
}

function getUtilizationStatus(percent) {
  if (percent >= 85) return "danger";
  if (percent >= 65) return "warning";
  return "brand";
}

const UpcomingCashflowSection = memo(function UpcomingCashflowSection({
  creditCards = [],
  isLoading = false,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const cards = Array.isArray(creditCards) ? creditCards : [];

  return (
    <Card
      as="section"
      tint="default"
      padding="sm"
      aria-label={isEn ? "Upcoming cashflow" : "Khoản thu/chi sắp tới"}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-ink-primary">
            {isEn ? "Upcoming cashflow" : "Khoản thu/chi sắp tới"}
          </h2>
          {!isLoading && cards.length > 0 && (
            <Link
              to="/transactions?tab=transfers"
              className="text-xs font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              {isEn ? "Pay credit card" : "Thanh toán thẻ tín dụng"}
            </Link>
          )}
        </div>

        {!isLoading && cards.length > 0 ? (
          <ul className="space-y-2.5">
            {cards.map((card) => {
              const dueBadge = getDueBadge(card.days_until_due, isEn);
              const utilPercent =
                card.utilization_percent != null
                  ? Number(card.utilization_percent)
                  : null;

              return (
                <li
                  key={card.account_id}
                  className="space-y-2.5 rounded-[12px] border border-border-soft bg-surface-2/70 px-4 py-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        icon={<CreditCard strokeWidth={1.75} />}
                        tone="expense"
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium text-ink-primary">
                            {card.name}
                          </p>
                          {dueBadge && (
                            <Badge variant={dueBadge.variant} size="sm">
                              {dueBadge.label}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                          {card.next_due_date
                            ? isEn
                              ? `Next due ${formatDate(card.next_due_date)} · Statement day ${card.billing_day ?? "—"}`
                              : `Hạn tới ${formatDate(card.next_due_date)} · Sao kê ngày ${card.billing_day ?? "—"}`
                            : isEn
                              ? `Statement day ${card.billing_day ?? "—"} · Due day ${card.due_day ?? "—"} monthly`
                              : `Sao kê ngày ${card.billing_day ?? "—"} · Hạn thanh toán ngày ${card.due_day ?? "—"} hàng tháng`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-right tabular-nums">
                      <span className="text-sm font-semibold text-expense">
                        {isEn ? "Debt" : "Dư nợ"}{" "}
                        {formatMoney(card.debt_amount, card.currency_code)}
                      </span>
                      <Link
                        to="/transactions?tab=transfers"
                        className="inline-flex h-8 items-center rounded-[8px] border border-border bg-brand-50 px-3 text-xs font-semibold text-brand-700 transition-colors hover:border-border-strong hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
                      >
                        {isEn ? "Pay" : "Thanh toán"}
                      </Link>
                    </div>
                  </div>

                  {utilPercent != null && card.credit_limit != null ? (
                    <div className="space-y-1 pl-11">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
                        <span>
                          {isEn ? "Credit limit usage" : "Mức sử dụng hạn mức"}
                        </span>
                        <span className="font-semibold text-ink-secondary">
                          {utilPercent.toFixed(1)}% ·{" "}
                          {formatMoney(card.credit_limit, card.currency_code)}
                        </span>
                      </div>
                      <ProgressBar
                        value={Math.min(utilPercent, 100)}
                        status={getUtilizationStatus(utilPercent)}
                        ariaLabel={`${card.name} ${utilPercent.toFixed(1)}%`}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}

        <div className="flex items-center gap-3 rounded-[12px] border border-border-soft bg-surface-2/60 px-4 py-3">
          <Avatar
            icon={<CalendarClock strokeWidth={1.75} />}
            tone="neutral"
            size="sm"
          />
          <p className="text-[13px] text-ink-muted">
            {isEn
              ? "No recurring transactions or loans yet."
              : "Chưa có dữ liệu giao dịch định kỳ & khoản vay."}
          </p>
        </div>
      </div>
    </Card>
  );
});

export default UpcomingCashflowSection;
