import { useMemo, useState } from "react";
import { useAccounts } from "@/features/accounts";
import { useAuth } from "@/features/auth";
import { useCategories } from "@/features/transactions";
import { ErrorState, PageContainer, Spinner } from "@/shared/components";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { useI18n } from "@/shared/i18n/i18nContext";
import { translateCategoryName } from "@/shared/lib/categoryLabels";
import {
  aggregateReportData,
  computePreviousRange,
  exportReportCsv,
  getBucketMeta,
  getPresetDateRange,
} from "../aggregation";
import {
  aggregateCashFlow,
  matchesSankeyNodeFilter,
} from "../lib/aggregateCashFlow";
import CashFlowReport from "../components/CashFlowReport";
import IncomeReport from "../components/IncomeReport";
import ReportFilterBar from "../components/ReportFilterBar";
import ReportHeader from "../components/ReportHeader";
import ReportSummary from "../components/ReportSummary";
import ReportTabs from "../components/ReportTabs";
import ReportTransactionTable from "../components/ReportTransactionTable";
import SpendingReport from "../components/SpendingReport";
import {
  useReportFxRates,
  useReportSubcategories,
  useReportTransactions,
  useSavedReportViews,
} from "../hooks";

const DEFAULT_RANGE = getPresetDateRange("last_90d");

const URL_DEFAULTS = {
  tab: "cashflow",
  preset: "last_90d",
  from_date: DEFAULT_RANGE.from_date,
  to_date: DEFAULT_RANGE.to_date,
  granularity: "month",
  account_id: "",
  category_id: "",
  currency: "",
  group_by: "category_sub",
};

const VALID_TABS = new Set(["cashflow", "spending", "income"]);
const VALID_GRANULARITIES = new Set(["day", "week", "month", "quarter"]);
const VALID_GROUP_BY = new Set(["category_sub", "category", "account", "merchant"]);

export default function ReportsPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [filters, setFilters] = useUrlFilters(URL_DEFAULTS);
  const activeTab = VALID_TABS.has(filters.tab) ? filters.tab : "cashflow";
  const granularity = VALID_GRANULARITIES.has(filters.granularity)
    ? filters.granularity
    : "month";
  const groupBy = VALID_GROUP_BY.has(filters.group_by)
    ? filters.group_by
    : "category_sub";

  // UI-only chart state & drill-down selections
  const [chartMode, setChartMode] = useState("grouped");
  const [topN, setTopN] = useState(8);
  const [selectedPeriod, setSelectedPeriod] = useState(null); // { key, fullLabel }
  const [selectedCategory, setSelectedCategory] = useState(null); // { id, label }
  const [selectedMerchant, setSelectedMerchant] = useState(null); // { id, label }
  const [selectedSankeyNode, setSelectedSankeyNode] = useState(null); // Sankey node with filterSpec

  const { views: savedViews, saveView, deleteView } = useSavedReportViews();

  const { data: accountsData } = useAccounts({ includeArchived: true });
  const accounts = useMemo(
    () => accountsData?.accounts ?? [],
    [accountsData?.accounts]
  );
  const baseCurrency =
    accountsData?.default_currency || user?.default_currency || "VND";

  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  const foreignCurrencies = useMemo(
    () => accounts.map((a) => a.currency_code).filter(Boolean),
    [accounts]
  );
  const availableCurrencies = useMemo(() => {
    const set = new Set([baseCurrency, ...foreignCurrencies]);
    return Array.from(set).filter(Boolean);
  }, [baseCurrency, foreignCurrencies]);

  const hasForeignAccounts = useMemo(
    () => foreignCurrencies.some((code) => code !== baseCurrency),
    [foreignCurrencies, baseCurrency]
  );

  const currencyMode = useMemo(() => {
    if (filters.currency === "ALL_CONVERTED" && availableCurrencies.length > 1) {
      return "ALL_CONVERTED";
    }
    if (filters.currency && availableCurrencies.includes(filters.currency)) {
      return filters.currency;
    }
    // When user's wallets include currencies different from default_currency (e.g. VND wallets with USD profile),
    // default to converted base currency (matching Dashboard) instead of showing an empty native-only screen.
    if (hasForeignAccounts && availableCurrencies.length > 1) {
      return "ALL_CONVERTED";
    }
    return baseCurrency;
  }, [filters.currency, availableCurrencies, hasForeignAccounts, baseCurrency]);

  const displayCurrency =
    currencyMode === "ALL_CONVERTED" ? baseCurrency : currencyMode;

  const { rateMap, isLoading: fxLoading } = useReportFxRates(baseCurrency, foreignCurrencies);

  const { data: categories = [] } = useCategories({ includeInactive: true });
  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const kindParam =
    activeTab === "spending"
      ? "expense"
      : activeTab === "income"
        ? "income"
        : "";

  const reportQuery = useReportTransactions({
    from_date: filters.from_date,
    to_date: filters.to_date,
    account_id: filters.account_id,
    kind: kindParam,
    category_id: filters.category_id,
  });

  // Prior period comparison for Income tab
  const previousRange = useMemo(
    () => computePreviousRange(filters.from_date, filters.to_date),
    [filters.from_date, filters.to_date]
  );
  const prevIncomeQuery = useReportTransactions(
    {
      from_date: previousRange?.from_date || "",
      to_date: previousRange?.to_date || "",
      account_id: filters.account_id,
      kind: "income",
      category_id: filters.category_id,
    },
    activeTab === "income" && Boolean(previousRange)
  );

  const rawTransactions = useMemo(
    () => reportQuery.data?.items ?? [],
    [reportQuery.data?.items]
  );

  // Filter transactions by native currency when not in ALL_CONVERTED mode
  const currencyScopedTransactions = useMemo(() => {
    if (currencyMode === "ALL_CONVERTED") return rawTransactions;
    return rawTransactions.filter((tx) => {
      const acc = accountMap[tx.account_id];
      const txCur = acc?.currency_code || baseCurrency;
      return txCur === currencyMode;
    });
  }, [rawTransactions, currencyMode, accountMap, baseCurrency]);

  // Resolve subcategories directly from embedded `GET /categories` payload
  const { subcategoryMap } = useReportSubcategories(categories);

  const aggregated = useMemo(
    () =>
      aggregateReportData({
        transactions: currencyScopedTransactions,
        accountMap,
        categoryMap,
        baseCurrency: displayCurrency,
        rateMap,
        granularity,
        lang,
      }),
    [
      currencyScopedTransactions,
      accountMap,
      categoryMap,
      displayCurrency,
      rateMap,
      granularity,
      lang,
    ]
  );

  const sankeyAggregated = useMemo(
    () =>
      aggregateCashFlow({
        transactions: rawTransactions,
        accountMap,
        categoryMap,
        subcategoryMap,
        currencyMode,
        baseCurrency,
        rateMap,
        groupBy,
        topN,
        lang,
        translateCategory: translateCategoryName,
      }),
    [
      rawTransactions,
      accountMap,
      categoryMap,
      subcategoryMap,
      currencyMode,
      baseCurrency,
      rateMap,
      groupBy,
      topN,
      lang,
    ]
  );

  const prevIncomeDecimal = useMemo(() => {
    const prevItems = prevIncomeQuery.data?.items;
    if (!prevItems || prevItems.length === 0) return null;
    const scopedPrev =
      currencyMode === "ALL_CONVERTED"
        ? prevItems
        : prevItems.filter((tx) => {
            const acc = accountMap[tx.account_id];
            return (acc?.currency_code || baseCurrency) === currencyMode;
          });
    const prevAgg = aggregateReportData({
      transactions: scopedPrev,
      accountMap,
      categoryMap,
      baseCurrency: displayCurrency,
      rateMap,
      granularity,
      lang,
    });
    return prevAgg.incomeDecimal;
  }, [
    prevIncomeQuery.data?.items,
    currencyMode,
    accountMap,
    categoryMap,
    baseCurrency,
    displayCurrency,
    rateMap,
    granularity,
    lang,
  ]);

  // Apply interactive chart drill-down filters to the transaction table
  const drilledTransactions = useMemo(() => {
    return currencyScopedTransactions.filter((tx) => {
      if (selectedSankeyNode?.filterSpec) {
        if (!matchesSankeyNodeFilter(tx, selectedSankeyNode.filterSpec)) {
          return false;
        }
      }
      if (selectedPeriod) {
        const bMeta = getBucketMeta(tx.transaction_date, granularity, isEn);
        if (bMeta.key !== selectedPeriod.key) return false;
      }
      if (selectedCategory) {
        const txCatId = tx.category_id ? String(tx.category_id) : "__uncategorized__";
        if (txCatId !== selectedCategory.id) return false;
      }
      if (selectedMerchant) {
        const mKey = (tx.merchant?.trim() || "").toLowerCase();
        if (mKey !== selectedMerchant.id) return false;
      }
      return true;
    });
  }, [
    currencyScopedTransactions,
    selectedSankeyNode,
    selectedPeriod,
    selectedCategory,
    selectedMerchant,
    granularity,
    isEn,
  ]);

  function clearDrillDown() {
    setSelectedPeriod(null);
    setSelectedCategory(null);
    setSelectedMerchant(null);
    setSelectedSankeyNode(null);
  }

  function handleTabChange(nextTab) {
    clearDrillDown();
    setFilters({ tab: nextTab, category_id: "" });
  }

  function handleSelectPreset(presetId) {
    clearDrillDown();
    const range = getPresetDateRange(presetId);
    const autoGranularity =
      presetId === "this_month" || presetId === "last_month"
        ? "day"
        : presetId === "last_90d"
          ? "week"
          : "month";
    setFilters({
      preset: presetId,
      from_date: range.from_date,
      to_date: range.to_date,
      granularity: autoGranularity,
    });
  }

  function handleDateChange(field, value) {
    clearDrillDown();
    setFilters({ preset: "custom", [field]: value });
  }

  function handleClearAllFilters() {
    clearDrillDown();
    setFilters({ account_id: "", category_id: "" });
  }

  const drillChips = useMemo(() => {
    const chips = [];
    if (selectedSankeyNode) {
      chips.push({
        key: "drill-sankey",
        prefix: isEn ? "Flow" : "Nhánh",
        label: selectedSankeyNode.label,
        onRemove: () => setSelectedSankeyNode(null),
      });
    }
    if (selectedPeriod) {
      chips.push({
        key: "drill-period",
        prefix: isEn ? "Period" : "Kỳ",
        label: selectedPeriod.fullLabel,
        onRemove: () => setSelectedPeriod(null),
      });
    }
    if (selectedCategory) {
      chips.push({
        key: "drill-cat",
        prefix: isEn ? "Category" : "Danh mục",
        label: selectedCategory.label,
        onRemove: () => setSelectedCategory(null),
      });
    }
    if (selectedMerchant) {
      chips.push({
        key: "drill-merchant",
        prefix: isEn ? "Merchant" : "Đối tác",
        label: selectedMerchant.label,
        onRemove: () => setSelectedMerchant(null),
      });
    }
    return chips;
  }, [selectedSankeyNode, selectedPeriod, selectedCategory, selectedMerchant, isEn]);

  return (
    <PageContainer className="space-y-6">
      <ReportHeader
        preset={filters.preset}
        fromDate={filters.from_date}
        toDate={filters.to_date}
        onSelectPreset={handleSelectPreset}
        onDateChange={handleDateChange}
        currencyMode={currencyMode}
        availableCurrencies={availableCurrencies}
        baseCurrency={baseCurrency}
        onCurrencyChange={(nextCurrency) => {
          clearDrillDown();
          setFilters({ currency: nextCurrency });
        }}
        canExport={drilledTransactions.length > 0}
        onExportCsv={() =>
          exportReportCsv({
            transactions: drilledTransactions,
            accountMap,
            categoryMap,
            fromDate: filters.from_date,
            toDate: filters.to_date,
            isTruncated: Boolean(reportQuery.data?.isTruncated),
            lang,
          })
        }
        savedViews={savedViews}
        onSaveView={(name) =>
          saveView(name, {
            tab: activeTab,
            preset: filters.preset,
            from_date: filters.from_date,
            to_date: filters.to_date,
            granularity,
            account_id: filters.account_id,
            category_id: filters.category_id,
            chartMode,
          })
        }
        onApplyView={(view) => {
          clearDrillDown();
          const cfg = view.config || {};
          if (cfg.chartMode) setChartMode(cfg.chartMode);
          setFilters({
            tab: cfg.tab || "cashflow",
            preset: cfg.preset || "custom",
            from_date: cfg.from_date || DEFAULT_RANGE.from_date,
            to_date: cfg.to_date || DEFAULT_RANGE.to_date,
            granularity: cfg.granularity || "month",
            account_id: cfg.account_id || "",
            category_id: cfg.category_id || "",
          });
        }}
        onDeleteView={deleteView}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ReportTabs value={activeTab} onChange={handleTabChange} />
      </div>

      <ReportFilterBar
        tab={activeTab}
        granularity={granularity}
        accountId={filters.account_id}
        categoryId={filters.category_id}
        accounts={accounts}
        categories={categories}
        onFilterChange={(next) => {
          clearDrillDown();
          setFilters(next);
        }}
        onClearAll={handleClearAllFilters}
        drillChips={drillChips}
      />

      {reportQuery.isLoading || (currencyMode === "ALL_CONVERTED" && fxLoading) ? (
        <Spinner label={isEn ? "Analyzing transactions…" : "Đang tổng hợp báo cáo…"} />
      ) : reportQuery.isError ? (
        <ErrorState
          message={
            reportQuery.error?.message ||
            (isEn
              ? "Could not load report data."
              : "Không thể tải dữ liệu báo cáo.")
          }
          onRetry={() => reportQuery.refetch()}
        />
      ) : (
        <>
          <ReportSummary
            tab={activeTab}
            summary={aggregated}
            currency={displayCurrency}
            isTruncated={Boolean(reportQuery.data?.isTruncated)}
            loadedCount={reportQuery.data?.loadedCount ?? 0}
          />

          {activeTab === "cashflow" && (
            <CashFlowReport
              sankeyAggregated={sankeyAggregated}
              fromDate={filters.from_date}
              toDate={filters.to_date}
              groupBy={groupBy}
              onGroupByChange={(nextGroup) => setFilters({ group_by: nextGroup })}
              topN={topN}
              onTopNChange={setTopN}
              selectedSankeyNode={selectedSankeyNode}
              onSelectSankeyNode={setSelectedSankeyNode}
              periods={aggregated.periods}
              currency={displayCurrency}
              chartMode={chartMode}
              onChartModeChange={setChartMode}
              selectedPeriodKey={selectedPeriod?.key ?? null}
              onSelectPeriod={setSelectedPeriod}
            />
          )}

          {activeTab === "spending" && (
            <SpendingReport
              periods={aggregated.periods}
              expenseCategories={aggregated.expenseCategories}
              expenseMerchants={aggregated.expenseMerchants}
              totalExpenseDecimal={aggregated.expenseDecimal}
              currency={displayCurrency}
              selectedPeriodKey={selectedPeriod?.key ?? null}
              selectedCategoryId={selectedCategory?.id ?? null}
              selectedMerchantKey={selectedMerchant?.id ?? null}
              onSelectPeriod={setSelectedPeriod}
              onSelectCategory={setSelectedCategory}
              onSelectMerchant={setSelectedMerchant}
            />
          )}

          {activeTab === "income" && (
            <IncomeReport
              periods={aggregated.periods}
              incomeCategories={aggregated.incomeCategories}
              incomeSources={aggregated.incomeSources}
              totalIncomeDecimal={aggregated.incomeDecimal}
              previousIncomeDecimal={prevIncomeDecimal}
              currency={displayCurrency}
              selectedPeriodKey={selectedPeriod?.key ?? null}
              selectedCategoryId={selectedCategory?.id ?? null}
              selectedMerchantKey={selectedMerchant?.id ?? null}
              onSelectPeriod={setSelectedPeriod}
              onSelectCategory={setSelectedCategory}
              onSelectMerchant={setSelectedMerchant}
            />
          )}

          <ReportTransactionTable
            transactions={drilledTransactions}
            accountMap={accountMap}
            categoryMap={categoryMap}
            title={
              drillChips.length > 0
                ? isEn
                  ? "Filtered Transactions (Drill-down)"
                  : "Giao dịch theo mục đang chọn"
                : isEn
                  ? "Transactions in Selected Period"
                  : "Danh sách giao dịch trong kỳ báo cáo"
            }
          />
        </>
      )}
    </PageContainer>
  );
}
