import { Button } from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";

export default function AccountSummaryCards({ summary, onSyncRates, syncingRates }) {
  const {
    default_currency = "VND",
    total_assets_base = 0,
    total_liabilities_base = 0,
    net_worth_base = 0,
    accounts = [],
    warnings = [],
  } = summary ?? {};

  const missingRateAccounts = accounts.filter(
    (acc) => acc.balance_base === null || acc.balance_base === undefined
  );

  const cards = [
    {
      label: "Tài sản ròng",
      value: formatMoney(net_worth_base, default_currency),
      sub: `Quy đổi theo ${default_currency}`,
      valueClass:
        Number(net_worth_base) < 0 ? "text-expense" : "text-ink-primary",
      featured: true,
    },
    {
      label: "Tổng tài sản",
      value: formatMoney(total_assets_base, default_currency),
      sub: "Tổng số dư dương các ví",
      valueClass: "text-income",
      featured: false,
    },
    {
      label: "Tổng dư nợ thẻ",
      value: formatMoney(total_liabilities_base, default_currency),
      sub: "Dư nợ thẻ tín dụng hiện tại",
      valueClass: "text-expense",
      featured: false,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {cards.map((card) => (
          <div key={card.label} className="px-5 py-4 sm:px-6 sm:py-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-secondary">
                {card.label}
              </p>
              {card.featured && (
                <span className="rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                  {default_currency}
                </span>
              )}
            </div>
            <p
              className={[
                "mt-2 font-semibold tracking-tight tabular-nums",
                card.featured ? "text-[28px] leading-tight" : "text-2xl leading-snug",
                card.valueClass,
              ].join(" ")}
            >
              {card.value}
            </p>
            <p className="mt-1 text-xs text-ink-muted">{card.sub}</p>
          </div>
        ))}
      </div>

      {(warnings.length > 0 || missingRateAccounts.length > 0) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-xs text-warning"
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Lưu ý quy đổi tỷ giá:</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              {warnings.map((w, idx) => (
                <li key={idx}>
                  {typeof w === "string" ? w : w.message ?? w.code}
                </li>
              ))}
              {warnings.length === 0 &&
                missingRateAccounts.map((acc) => (
                  <li key={acc.id}>
                    Ví <strong>{acc.name}</strong> ({acc.currency_code}) chưa có tỷ
                    giá quy đổi sang {default_currency}, tạm chưa tính vào tổng tài
                    sản.
                  </li>
                ))}
            </ul>
          </div>

          {onSyncRates && (
            <Button
              variant="secondary"
              size="sm"
              loading={syncingRates}
              onClick={onSyncRates}
            >
              Đồng bộ tỷ giá VCB
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
