import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Banknote,
  Building2,
  CreditCard,
  PiggyBank,
  Smartphone,
  Wallet,
} from "lucide-react";
import { useAccounts } from "@/features/accounts";
import { Avatar, Money } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

const KIND_ICON = {
  cash: Banknote,
  bank: Building2,
  e_wallet: Smartphone,
  savings: PiggyBank,
  credit_card: CreditCard,
};

const AccountBalancesWidget = memo(function AccountBalancesWidget() {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const { data, isLoading, isError, error, refetch } = useAccounts({
    includeArchived: false,
  });

  const defaultCurrency = data?.default_currency || "VND";
  const activeAccounts = useMemo(() => {
    const raw = data?.accounts ?? [];
    return raw.filter((a) => !a.is_archived).slice(0, 6);
  }, [data?.accounts]);

  return (
    <SectionCard
      title={isEn ? "Account Balances" : "Số dư các ví & thẻ"}
      subtitle={
        isEn
          ? "Active wallets and credit cards"
          : "Các tài khoản đang hoạt động"
      }
      actionLabel={isEn ? "All accounts" : "Xem tất cả"}
      actionTo="/accounts"
      className="h-full"
    >
      {isLoading ? (
        <div className="space-y-2.5 px-5 pb-5 pt-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-3 rounded-[10px] border border-border-soft p-2.5"
            >
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-[10px] skeleton-shimmer" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-28 rounded-[6px] skeleton-shimmer" />
                  <div className="h-3 w-16 rounded-[6px] skeleton-shimmer" />
                </div>
              </div>
              <div className="h-4 w-20 rounded-[6px] skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <SectionErrorBlock
          message={
            error?.message ||
            (isEn ? "Could not load account balances." : "Không thể tải số dư tài khoản.")
          }
          onRetry={() => refetch()}
        />
      ) : activeAccounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 pb-9 pt-5 text-center">
          <Avatar icon={<Wallet strokeWidth={1.75} />} tone="brand" size="lg" className="mb-3" />
          <p className="text-sm font-semibold text-ink-primary">
            {isEn ? "No active wallets yet" : "Chưa có ví hoạt động"}
          </p>
          <Link
            to="/accounts"
            className="mt-4 inline-flex h-9 items-center justify-center rounded-[10px] bg-brand px-4 text-xs font-semibold text-[var(--color-brand-ink)] transition-colors hover:bg-brand-hover"
          >
            {isEn ? "Add wallet" : "Thêm ví đầu tiên"}
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border-soft px-4 pb-4 pt-1 sm:px-5">
          {activeAccounts.map((acc) => {
            const Icon = KIND_ICON[acc.kind] || Wallet;
            const isCredit = acc.kind === "credit_card";
            const isNeg = Number(acc.current_balance) < 0;
            const showBase =
              acc.currency_code !== defaultCurrency &&
              acc.balance_base !== null &&
              acc.balance_base !== undefined;

            return (
              <li
                key={acc.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={[
                      "flex size-9 shrink-0 items-center justify-center rounded-[10px] border",
                      isCredit
                        ? "border-expense-border bg-expense-bg text-expense"
                        : "border-brand-border bg-brand-soft text-brand",
                    ].join(" ")}
                    aria-hidden="true"
                  >
                    <Icon className="size-4" strokeWidth={1.85} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {acc.name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {acc.bank_name || acc.currency_code}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <Money
                    value={acc.current_balance}
                    currency={acc.currency_code}
                    className={[
                      "text-sm font-semibold",
                      isNeg ? "text-expense" : "text-ink-primary",
                    ].join(" ")}
                  />
                  {showBase && (
                    <p className="text-[11px] text-ink-muted">
                      ≈ {formatMoney(acc.balance_base, defaultCurrency)}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
});

export default AccountBalancesWidget;
