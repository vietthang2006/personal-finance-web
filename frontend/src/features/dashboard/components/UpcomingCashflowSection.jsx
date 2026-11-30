import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CreditCard } from "lucide-react";
import { Avatar, Card } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { decimalToCents } from "../decimalMath";

const UpcomingCashflowSection = memo(function UpcomingCashflowSection({
  accounts = [],
  isLoading = false,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const creditCardsWithDebt = useMemo(() => {
    return accounts.filter((acc) => {
      if (acc.is_archived || acc.kind !== "credit_card") return false;
      const cents = decimalToCents(acc.current_balance);
      return (
        cents !== null &&
        cents < 0n &&
        (acc.billing_day != null || acc.due_day != null)
      );
    });
  }, [accounts]);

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
          {!isLoading && creditCardsWithDebt.length > 0 && (
            <Link
              to="/transactions?tab=transfers"
              className="text-xs font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              {isEn ? "Pay credit card" : "Thanh toán thẻ tín dụng"}
            </Link>
          )}
        </div>

        {!isLoading && creditCardsWithDebt.length > 0 ? (
          <ul className="space-y-2">
            {creditCardsWithDebt.map((card) => (
              <li
                key={card.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-shell px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    icon={<CreditCard strokeWidth={1.75} />}
                    tone="expense"
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {card.name}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {isEn
                        ? `Statement day ${card.billing_day ?? "—"} · Due day ${card.due_day ?? "—"} monthly`
                        : `Sao kê ngày ${card.billing_day ?? "—"} · Hạn thanh toán ngày ${card.due_day ?? "—"} hàng tháng`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-right tabular-nums">
                  <span className="text-sm font-semibold text-expense">
                    {isEn ? "Debt" : "Dư nợ"}{" "}
                    {formatMoney(
                      String(card.current_balance).replace(/^-/, ""),
                      card.currency_code
                    )}
                  </span>
                  <Link
                    to="/transactions?tab=transfers"
                    className="inline-flex h-8 items-center rounded-full bg-brand-50 px-3 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    {isEn ? "Pay" : "Thanh toán"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex items-center gap-3 rounded-2xl bg-shell/75 px-4 py-3">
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
