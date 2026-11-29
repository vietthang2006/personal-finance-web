import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { formatMoney } from "@/shared/lib/formatMoney";
import { decimalToCents } from "../decimalMath";
import { SectionCard } from "./SectionCard";

const calendarClockIcon = (
  <svg
    className="size-4 shrink-0 text-ink-muted"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="2.25" y="3.25" width="11.5" height="10.25" rx="1.75" />
    <path d="M5.25 2v2.25M10.75 2v2.25M2.25 6.5h11.5" />
  </svg>
);

const UpcomingCashflowSection = memo(function UpcomingCashflowSection({
  accounts = [],
  isLoading = false,
}) {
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
    <SectionCard
      title="Khoản thu/chi sắp tới"
      subtitle="Lịch giao dịch định kỳ, hóa đơn và kỳ thanh toán thẻ"
    >
      <div className="space-y-3.5 px-5 py-4">
        {!isLoading && creditCardsWithDebt.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-secondary">
              Chu kỳ thẻ tín dụng đang có dư nợ
            </p>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface-subtle">
              {creditCardsWithDebt.map((card) => (
                <li
                  key={card.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-primary">
                      {card.name}
                    </p>
                    <p className="mt-0.5 text-ink-secondary tabular-nums">
                      Sao kê ngày {card.billing_day ?? "—"} · Hạn thanh toán ngày{" "}
                      {card.due_day ?? "—"} hàng tháng
                    </p>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="font-semibold text-expense">
                      Dư nợ{" "}
                      {formatMoney(
                        String(card.current_balance).replace(/^-/, ""),
                        card.currency_code
                      )}
                    </p>
                    <Link
                      to="/transactions?tab=transfers"
                      className="text-[11px] font-medium text-brand hover:underline"
                    >
                      Thanh toán thẻ
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex items-start gap-3 rounded-lg border border-dashed border-border-strong bg-surface-subtle px-4 py-3.5">
          <span className="mt-0.5">{calendarClockIcon}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold text-ink-primary">
                Giao dịch định kỳ & khoản vay
              </p>
              <span className="inline-flex items-center rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                Chưa có dữ liệu
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Backend hiện chưa cung cấp endpoint lịch thu/chi định kỳ hoặc lịch trả nợ sắp tới (cần bổ sung API{" "}
              <code className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[11px] text-ink-primary">
                /api/v1/recurring
              </code>{" "}
              và{" "}
              <code className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[11px] text-ink-primary">
                /api/v1/loans
              </code>
              ).
            </p>
          </div>
        </div>
      </div>
    </SectionCard>
  );
});

export default UpcomingCashflowSection;
