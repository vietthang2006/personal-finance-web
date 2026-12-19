import { useMemo, useState } from "react";
import { useAuth } from "@/features/auth";
import { PageContainer } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMonthLabel } from "@/shared/lib/formatDate";
import AccountBalancesWidget from "../components/AccountBalancesWidget";
import AllocationChartSection from "../components/AllocationChartSection";
import BudgetOverviewSection from "../components/BudgetOverviewSection";
import CashflowChartSection from "../components/CashflowChartSection";
import CustomizeDashboardDrawer from "../components/CustomizeDashboardDrawer";
import DashboardHeader from "../components/DashboardHeader";
import FinancialInsightsSection from "../components/FinancialInsightsSection";
import FinancialSummarySection from "../components/FinancialSummarySection";
import RecentTransactionsSection from "../components/RecentTransactionsSection";
import SavingsGoalsSection from "../components/SavingsGoalsSection";
import SpendingHeatmapSection from "../components/SpendingHeatmapSection";
import UpcomingCashflowSection from "../components/UpcomingCashflowSection";
import WelcomeSetupCard from "../components/WelcomeSetupCard";
import { useDashboardOverview } from "../hooks";
import { useDashboardLayout } from "../useDashboardLayout";

function extractErrorMessage(error, fallback) {
  return error?.message || fallback;
}

function getLocalCurrentMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [selectedMonth, setSelectedMonth] = useState(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const localCurrentMonth = useMemo(() => getLocalCurrentMonth(), []);
  const {
    widgets,
    density,
    setDensity,
    toggleWidget,
    moveWidget,
    reorderWidget,
    applyOrder,
    resetLayout,
  } = useDashboardLayout();

  const overviewQuery = useDashboardOverview({
    month: selectedMonth,
    recentLimit: 5,
  });

  const overview = overviewQuery.data;
  const baseCurrency = overview?.currency || user?.default_currency || "VND";
  const period = overview?.period ?? null;
  const currentMonth =
    period?.is_current_month && period?.month ? period.month : localCurrentMonth;
  const monthLabel = formatMonthLabel(
    period?.month || selectedMonth || currentMonth,
    lang
  );

  const displayName = user?.full_name?.trim() || user?.username?.trim() || "";
  const isInitialLoading = overviewQuery.isLoading && !overview;
  const isError = overviewQuery.isError && !overview;
  const handleRetry = () => overviewQuery.refetch();

  const gridGap = density === "compact" ? "gap-4" : "gap-6";
  const pageSpacing = density === "compact" ? "space-y-4" : "space-y-6";

  function renderWidgetSection(widgetId) {
    if (widgetId === "insights") {
      if (isInitialLoading || isError) return null;
      return (
        <FinancialInsightsSection
          key="insights"
          overview={overview}
          currency={baseCurrency}
        />
      );
    }

    if (widgetId === "analytics") {
      return (
        <div
          key="analytics"
          className={`grid grid-cols-1 ${gridGap} xl:grid-cols-12 xl:items-stretch`}
        >
          <div className="xl:col-span-7">
            <CashflowChartSection
              dailyCashflow={overview?.daily_cashflow}
              currency={baseCurrency}
              period={period}
              isLoading={isInitialLoading}
              isError={isError}
              errorMessage={extractErrorMessage(
                overviewQuery.error,
                isEn
                  ? "Could not load monthly cashflow chart data."
                  : "Không thể tải dữ liệu biểu đồ dòng tiền trong tháng."
              )}
              onRetry={handleRetry}
            />
          </div>

          <div className="xl:col-span-5">
            <AllocationChartSection
              expenseBreakdown={overview?.expense_breakdown}
              assetAllocation={overview?.asset_allocation}
              currency={baseCurrency}
              monthLabel={monthLabel}
              isLoading={isInitialLoading}
              isError={isError}
              errorMessage={extractErrorMessage(
                overviewQuery.error,
                isEn
                  ? "Could not load financial breakdown."
                  : "Không thể tải cơ cấu chi tiêu & phân bổ tài sản."
              )}
              onRetry={handleRetry}
            />
          </div>
        </div>
      );
    }

    if (widgetId === "planning") {
      return (
        <div
          key="planning"
          className={`grid grid-cols-1 ${gridGap} lg:grid-cols-12 lg:items-stretch`}
        >
          <div className="lg:col-span-7">
            <BudgetOverviewSection
              budget={overview?.current_budget?.budget ?? null}
              progress={overview?.current_budget?.progress ?? null}
              otherActiveCount={overview?.current_budget?.other_active_count ?? 0}
              currency={baseCurrency}
              isLoading={isInitialLoading}
              isError={isError}
              errorMessage={extractErrorMessage(
                overviewQuery.error,
                isEn
                  ? "Could not load this month's budget progress."
                  : "Không thể tải tiến độ ngân sách tháng này."
              )}
              onRetry={handleRetry}
            />
          </div>

          <div className="lg:col-span-5">
            <SavingsGoalsSection
              goals={overview?.goals_summary?.items}
              currency={baseCurrency}
              isLoading={isInitialLoading}
              isError={isError}
              errorMessage={extractErrorMessage(
                overviewQuery.error,
                isEn
                  ? "Could not load savings goals."
                  : "Không thể tải danh sách mục tiêu tiết kiệm."
              )}
              onRetry={handleRetry}
            />
          </div>
        </div>
      );
    }

    if (widgetId === "activity") {
      return (
        <div
          key="activity"
          className={`grid grid-cols-1 ${gridGap} lg:grid-cols-12 lg:items-stretch`}
        >
          <div className="lg:col-span-7">
            <RecentTransactionsSection
              items={overview?.recent_activity}
              fallbackCurrency={baseCurrency}
              isLoading={isInitialLoading}
              isError={isError}
              errorMessage={extractErrorMessage(
                overviewQuery.error,
                isEn
                  ? "Could not load recent transactions."
                  : "Không thể tải danh sách giao dịch gần đây."
              )}
              onRetry={handleRetry}
            />
          </div>

          <div className="lg:col-span-5">
            <AccountBalancesWidget />
          </div>
        </div>
      );
    }

    if (widgetId === "heatmap") {
      return (
        <SpendingHeatmapSection
          key="heatmap"
          dailyCashflow={overview?.daily_cashflow}
          currency={baseCurrency}
          isLoading={isInitialLoading}
        />
      );
    }

    if (widgetId === "upcoming") {
      return (
        <UpcomingCashflowSection
          key="upcoming"
          creditCards={overview?.upcoming_credit_cards}
          isLoading={isInitialLoading}
        />
      );
    }

    return null;
  }

  return (
    <PageContainer className={pageSpacing}>
      <DashboardHeader
        displayName={displayName}
        lastUpdatedAt={overviewQuery.dataUpdatedAt}
        isSyncing={overviewQuery.isFetching}
        hasTransactionRoute={true}
        stagedBatchCount={overview?.pending_imports?.staged_batch_count ?? 0}
        stagedValidRows={overview?.pending_imports?.staged_valid_rows ?? 0}
        selectedMonth={selectedMonth}
        currentMonth={currentMonth}
        onMonthChange={setSelectedMonth}
        onOpenCustomize={() => setCustomizeOpen(true)}
      />

      <WelcomeSetupCard onSelectFocus={applyOrder} />

      <FinancialSummarySection
        currency={baseCurrency}
        period={period}
        accountsSummary={overview?.accounts_summary}
        cashflowSummary={overview?.cashflow_summary}
        dailyCashflow={overview?.daily_cashflow}
        currentBudgetProgress={overview?.current_budget?.progress ?? null}
        isLoading={isInitialLoading}
        isError={isError}
        onRetry={handleRetry}
      />

      {widgets.filter((w) => w.visible).map((w) => renderWidgetSection(w.id))}

      <CustomizeDashboardDrawer
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        widgets={widgets}
        density={density}
        onDensityChange={setDensity}
        onToggle={toggleWidget}
        onMove={moveWidget}
        onReorder={reorderWidget}
        onReset={resetLayout}
      />
    </PageContainer>
  );
}
