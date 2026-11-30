import { useMemo } from "react";
import { useAccounts } from "@/features/accounts";
import { useAuth } from "@/features/auth";
import { useGoals } from "@/features/goals";
import { useImportBatches } from "@/features/imports";
import { useCategories } from "@/features/transactions";
import { useI18n } from "@/shared/i18n/i18nContext";
import AllocationChartSection from "../components/AllocationChartSection";
import BudgetOverviewSection from "../components/BudgetOverviewSection";
import CashflowChartSection from "../components/CashflowChartSection";
import DashboardHeader from "../components/DashboardHeader";
import FinancialSummarySection from "../components/FinancialSummarySection";
import RecentTransactionsSection from "../components/RecentTransactionsSection";
import SavingsGoalsSection from "../components/SavingsGoalsSection";
import UpcomingCashflowSection from "../components/UpcomingCashflowSection";
import {
  aggregateCashflowByCurrency,
  centsToDecimalString,
  decimalToCents,
  getCurrentMonthWindow,
} from "../decimalMath";
import {
  useCurrentMonthBudget,
  useDashboardFxRates,
  useMonthlyTransactionsWindow,
  useRecentActivity,
} from "../hooks";

function extractErrorMessage(error, fallback) {
  return error?.message || fallback;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";

  const monthWindow = useMemo(() => getCurrentMonthWindow(), []);

  // Mỗi khu vực dữ liệu gọi hook riêng để độc lập trạng thái tải / lỗi / rỗng
  const accountsQuery = useAccounts({ includeArchived: true });
  const categoriesQuery = useCategories({ includeInactive: true });
  const monthlyTxQuery = useMonthlyTransactionsWindow({
    fromDate: monthWindow.startISO,
    toDate: monthWindow.endISO,
  });
  const recentActivity = useRecentActivity(5);
  const monthBudget = useCurrentMonthBudget();
  const goalsQuery = useGoals();
  const importsQuery = useImportBatches({ limit: 20 });

  const baseCurrency =
    accountsQuery.data?.default_currency || user?.default_currency || "VND";

  const allAccounts = useMemo(
    () => accountsQuery.data?.accounts ?? [],
    [accountsQuery.data?.accounts]
  );

  // Map O(1) cho tra cứu ví và danh mục ở bảng giao dịch & dòng tiền
  const accountById = useMemo(() => {
    const map = new Map();
    for (let i = 0; i < allAccounts.length; i += 1) {
      map.set(allAccounts[i].id, allAccounts[i]);
    }
    return map;
  }, [allAccounts]);

  const categoryById = useMemo(() => {
    const list = Array.isArray(categoriesQuery.data) ? categoriesQuery.data : [];
    const map = new Map();
    for (let i = 0; i < list.length; i += 1) {
      map.set(list[i].id, list[i]);
    }
    return map;
  }, [categoriesQuery.data]);

  // Tính tổng số dư ròng chỉ trên các ví ĐANG HOẠT ĐỘNG bằng số nguyên BigInt
  // Không cộng trực tiếp khác loại tiền tệ; tách bạch tài sản dương và dư nợ thẻ
  const accountsSummary = useMemo(() => {
    const activeAccounts = [];
    let totalAssetsCents = 0n;
    let totalLiabilitiesCents = 0n;
    let missingRateCount = 0;

    for (let i = 0; i < allAccounts.length; i += 1) {
      const acc = allAccounts[i];
      if (acc.is_archived) continue;
      activeAccounts.push(acc);

      const rawBalanceCents = decimalToCents(acc.current_balance);
      if (rawBalanceCents === null) continue;

      let convertedCents = null;
      if (acc.balance_base !== null && acc.balance_base !== undefined) {
        convertedCents = decimalToCents(acc.balance_base);
      } else if (acc.currency_code === baseCurrency) {
        convertedCents = rawBalanceCents;
      }

      if (convertedCents === null) {
        missingRateCount += 1;
        continue;
      }

      if (rawBalanceCents < 0n) {
        const absLiability = convertedCents < 0n ? -convertedCents : convertedCents;
        totalLiabilitiesCents += absLiability;
      } else {
        totalAssetsCents += convertedCents;
      }
    }

    const netWorthCents = totalAssetsCents - totalLiabilitiesCents;

    return {
      activeAccounts,
      totalAssetsBase: centsToDecimalString(totalAssetsCents),
      totalLiabilitiesBase: centsToDecimalString(totalLiabilitiesCents),
      netWorthBase: centsToDecimalString(netWorthCents),
      hasLiabilities: totalLiabilitiesCents > 0n,
      netWorthNegative: netWorthCents < 0n,
      missingRateCount,
    };
  }, [allAccounts, baseCurrency]);

  const { rateByCurrency, isLoading: fxLoading } = useDashboardFxRates(
    monthlyTxQuery.data?.items,
    accountById,
    baseCurrency
  );

  const monthlyCashflow = useMemo(() => {
    const items = monthlyTxQuery.data?.items ?? [];
    return aggregateCashflowByCurrency(items, accountById, baseCurrency, rateByCurrency);
  }, [monthlyTxQuery.data?.items, accountById, baseCurrency, rateByCurrency]);

  const pendingImports = useMemo(() => {
    const batches = Array.isArray(importsQuery.data) ? importsQuery.data : [];
    let stagedBatchCount = 0;
    let stagedValidRows = 0;
    for (let i = 0; i < batches.length; i += 1) {
      if (batches[i].status === "staged") {
        stagedBatchCount += 1;
        stagedValidRows += Number(batches[i].valid_rows ?? 0);
      }
    }
    return { stagedBatchCount, stagedValidRows };
  }, [importsQuery.data]);

  const displayName = user?.full_name?.trim() || user?.username?.trim() || "";

  const isAnySyncing =
    accountsQuery.isFetching ||
    monthlyTxQuery.isFetching ||
    recentActivity.isFetching ||
    monthBudget.isFetching ||
    goalsQuery.isFetching;

  const lastUpdatedAt = Math.max(
    accountsQuery.dataUpdatedAt || 0,
    monthlyTxQuery.dataUpdatedAt || 0,
    recentActivity.dataUpdatedAt || 0,
    monthBudget.dataUpdatedAt || 0,
    goalsQuery.dataUpdatedAt || 0
  );

  return (
    <div className="space-y-6">
      <DashboardHeader
        displayName={displayName}
        lastUpdatedAt={lastUpdatedAt}
        isSyncing={isAnySyncing}
        hasTransactionRoute={true}
        stagedBatchCount={pendingImports.stagedBatchCount}
        stagedValidRows={pendingImports.stagedValidRows}
      />

      <FinancialSummarySection
        currency={baseCurrency}
        monthWindow={monthWindow}
        accountsSummary={accountsSummary}
        accountsLoading={accountsQuery.isLoading}
        accountsError={accountsQuery.isError}
        onRetryAccounts={() => accountsQuery.refetch()}
        cashflow={monthlyCashflow}
        cashflowLoading={monthlyTxQuery.isLoading || fxLoading}
        cashflowError={monthlyTxQuery.isError}
        onRetryCashflow={() => monthlyTxQuery.refetch()}
        isCashflowTruncated={Boolean(monthlyTxQuery.data?.isTruncated)}
      />

      {/* Hàng 2: Biểu đồ dòng tiền & Cơ cấu chi tiêu / phân bổ tài sản */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-stretch">
        <div className="xl:col-span-7">
          <CashflowChartSection
            items={monthlyTxQuery.data?.items}
            accountById={accountById}
            rateByCurrency={rateByCurrency}
            currency={baseCurrency}
            monthWindow={monthWindow}
            isLoading={monthlyTxQuery.isLoading || accountsQuery.isLoading || fxLoading}
            isError={monthlyTxQuery.isError}
            errorMessage={extractErrorMessage(
              monthlyTxQuery.error,
              isEn
                ? "Could not load monthly cashflow chart data."
                : "Không thể tải dữ liệu biểu đồ dòng tiền trong tháng."
            )}
            onRetry={() => monthlyTxQuery.refetch()}
          />
        </div>

        <div className="xl:col-span-5">
          <AllocationChartSection
            transactions={monthlyTxQuery.data?.items}
            accounts={accountsSummary.activeAccounts}
            accountById={accountById}
            rateByCurrency={rateByCurrency}
            categoryById={categoryById}
            currency={baseCurrency}
            monthLabel={monthWindow.monthLabel}
            isLoadingTx={
              monthlyTxQuery.isLoading || fxLoading ||
              accountsQuery.isLoading ||
              categoriesQuery.isLoading
            }
            isErrorTx={monthlyTxQuery.isError}
            errorTxMessage={extractErrorMessage(
              monthlyTxQuery.error,
              isEn
                ? "Could not load monthly spending breakdown."
                : "Không thể tải cơ cấu chi tiêu trong tháng."
            )}
            onRetryTx={() => monthlyTxQuery.refetch()}
            isLoadingAccounts={accountsQuery.isLoading}
            isErrorAccounts={accountsQuery.isError}
            errorAccountsMessage={extractErrorMessage(
              accountsQuery.error,
              isEn
                ? "Could not load asset allocation by wallet."
                : "Không thể tải phân bổ tài sản theo ví."
            )}
            onRetryAccounts={() => accountsQuery.refetch()}
          />
        </div>
      </div>

      {/* Hàng 3: Giao dịch gần đây + Ngân sách tháng này + Mục tiêu tiết kiệm */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-6 xl:col-span-5">
          <RecentTransactionsSection
            items={recentActivity.items}
            accountById={accountById}
            categoryById={categoryById}
            fallbackCurrency={baseCurrency}
            isLoading={recentActivity.isLoading || accountsQuery.isLoading}
            isError={recentActivity.isError}
            errorMessage={extractErrorMessage(
              recentActivity.error,
              isEn
                ? "Could not load recent transactions."
                : "Không thể tải danh sách giao dịch gần đây."
            )}
            onRetry={() => recentActivity.refetch()}
          />
        </div>

        <div className="lg:col-span-6 xl:col-span-4">
          <BudgetOverviewSection
            budget={monthBudget.budget}
            progress={monthBudget.progress}
            otherActiveCount={monthBudget.otherActiveCount}
            currency={baseCurrency}
            isLoading={monthBudget.isLoading}
            isError={monthBudget.isError}
            errorMessage={extractErrorMessage(
              monthBudget.error,
              isEn
                ? "Could not load this month's budget progress."
                : "Không thể tải tiến độ ngân sách tháng này."
            )}
            onRetry={() => monthBudget.refetch()}
          />
        </div>

        <div className="lg:col-span-12 xl:col-span-3">
          <SavingsGoalsSection
            goals={goalsQuery.data}
            currency={baseCurrency}
            isLoading={goalsQuery.isLoading}
            isError={goalsQuery.isError}
            errorMessage={extractErrorMessage(
              goalsQuery.error,
              isEn
                ? "Could not load savings goals."
                : "Không thể tải danh sách mục tiêu tiết kiệm."
            )}
            onRetry={() => goalsQuery.refetch()}
          />
        </div>
      </div>

      <UpcomingCashflowSection
        accounts={allAccounts}
        isLoading={accountsQuery.isLoading}
      />
    </div>
  );
}
