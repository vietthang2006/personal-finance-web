import {
  ArrowDownLeft,
  CreditCard,
  Info,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { Button, Card } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";

export default function AccountSummaryCards({ summary, onSyncRates, syncingRates }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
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

  const hasDebt = Number(total_liabilities_base) > 0;

  const cards = [
    {
      label: isEn ? "Net worth" : "Tài sản ròng",
      value: formatMoney(net_worth_base, default_currency),
      sub: isEn ? `Converted to ${default_currency}` : `Quy đổi theo ${default_currency}`,
      valueClass:
        Number(net_worth_base) < 0 ? "text-expense" : "text-ink-primary",
      tint: "lavender",
      icon: Wallet,
      iconClass: "text-brand-700",
      featured: true,
    },
    {
      label: isEn ? "Total assets" : "Tổng tài sản",
      value: formatMoney(total_assets_base, default_currency),
      sub: isEn ? "Sum of positive account balances" : "Tổng số dư dương các tài khoản",
      valueClass: "text-income",
      tint: "mint",
      icon: ArrowDownLeft,
      iconClass: "text-income",
      featured: false,
    },
    {
      label: isEn ? "Total card debt" : "Tổng dư nợ thẻ",
      value: formatMoney(total_liabilities_base, default_currency),
      sub: hasDebt
        ? isEn
          ? "Current credit card liabilities"
          : "Dư nợ thẻ tín dụng hiện tại"
        : isEn
          ? "No credit card debt"
          : "Không có dư nợ thẻ tín dụng",
      valueClass: hasDebt ? "text-expense" : "text-ink-primary",
      tint: hasDebt ? "peach" : "default",
      icon: CreditCard,
      iconClass: hasDebt ? "text-expense" : "text-ink-muted",
      featured: false,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.label}
              tint={card.tint}
              decorative
              padding="md"
              className={
                card.featured
                  ? "border-t-2 border-t-brand-500"
                  : card.tint === "mint"
                    ? "border-t-2 border-t-income"
                    : card.tint === "peach"
                      ? "border-t-2 border-t-expense"
                      : "border-t-2 border-t-border"
              }
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-semibold text-ink-secondary">
                    {card.label}
                  </p>
                  {card.featured && (
                    <span className="rounded-none border border-border bg-shell/85 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                      {default_currency}
                    </span>
                  )}
                </div>

                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-none border border-border bg-shell/90 shadow-2xs ${card.iconClass}`}
                  aria-hidden="true"
                >
                  <Icon className="size-[18px]" strokeWidth={1.75} />
                </span>
              </div>

              <p
                className={[
                  "mt-3 font-semibold leading-tight tracking-[-0.02em] tabular-nums",
                  card.featured
                    ? "text-[26px] sm:text-[28px]"
                    : "text-2xl sm:text-[26px]",
                  card.valueClass,
                ].join(" ")}
              >
                {card.value}
              </p>
              <p className="mt-2 text-xs text-ink-secondary">{card.sub}</p>
            </Card>
          );
        })}
      </div>

      {(warnings.length > 0 || missingRateAccounts.length > 0) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-none border border-warning-border border-l-4 border-l-warning bg-warning-bg px-4 py-3.5 text-[13px] text-warning"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">
                {isEn ? "Exchange rate notice" : "Lưu ý quy đổi tỷ giá"}
              </p>
              {warnings.map((w, idx) => (
                <p key={idx} className="leading-snug">
                  {typeof w === "string" ? w : w.message ?? w.code}
                </p>
              ))}
              {warnings.length === 0 &&
                missingRateAccounts.map((acc) => (
                  <p key={acc.id} className="leading-snug">
                    {isEn ? (
                      <>
                        Wallet <strong>{acc.name}</strong> ({acc.currency_code}) has no
                        exchange rate to {default_currency} yet and is excluded from total
                        assets.
                      </>
                    ) : (
                      <>
                        Ví <strong>{acc.name}</strong> ({acc.currency_code}) chưa có tỷ
                        giá quy đổi sang {default_currency}, tạm chưa tính vào tổng tài
                        sản.
                      </>
                    )}
                  </p>
                ))}
            </div>
          </div>

          {onSyncRates && (
            <Button
              variant="secondary"
              size="sm"
              className="bg-shell text-ink-primary shadow-2xs hover:bg-surface"
              loading={syncingRates}
              onClick={onSyncRates}
            >
              <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{isEn ? "Sync VCB rates" : "Đồng bộ tỷ giá VCB"}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
