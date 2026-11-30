import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { getLatestExchangeRate } from "@/features/accounts/api";
import { useBudgets, useBudgetProgress } from "@/features/budgets";
import { useTransactions, useTransfers } from "@/features/transactions";
import { toISODate } from "@/shared/lib/formatDate";
import { fetchTransactionsForWindow } from "./api";

export const dashboardKeys = {
  all: ["dashboard"],
  monthlyWindow: (fromDate, toDate) => ["transactions", "monthly-window", { fromDate, toDate }],
};

/**
 * Lấy giao dịch trong tháng hiện tại (dùng prefix ["transactions", ...] để tự động làm mới
 * khi người dùng thêm/sửa/xóa giao dịch, xác nhận sao kê hoặc trích quỹ mục tiêu).
 */
export function useMonthlyTransactionsWindow({ fromDate, toDate }) {
  return useQuery({
    queryKey: dashboardKeys.monthlyWindow(fromDate, toDate),
    queryFn: () => fetchTransactionsForWindow({ fromDate, toDate }),
    enabled: Boolean(fromDate && toDate),
  });
}

/**
 * Lấy tỷ giá mới nhất (VCB) cho các ngoại tệ xuất hiện trong giao dịch tháng để quy đổi sang baseCurrency.
 */
export function useDashboardFxRates(transactions, accountById, baseCurrency) {
  const foreignCurrencies = useMemo(() => {
    if (!Array.isArray(transactions) || !accountById || !baseCurrency) return [];
    const set = new Set();
    for (let i = 0; i < transactions.length; i += 1) {
      const acc = accountById.get(transactions[i].account_id);
      if (acc?.currency_code && acc.currency_code !== baseCurrency) {
        set.add(acc.currency_code);
      }
    }
    return Array.from(set).sort();
  }, [transactions, accountById, baseCurrency]);

  const queries = useQueries({
    queries: foreignCurrencies.map((txCurrency) => ({
      queryKey: [
        "accounts",
        "fx",
        {
          baseCurrency: txCurrency,
          targetCurrency: baseCurrency,
          rateType: "transfer_buy",
          source: "VCB",
        },
      ],
      queryFn: () =>
        getLatestExchangeRate({
          baseCurrency: txCurrency,
          targetCurrency: baseCurrency,
          rateType: "transfer_buy",
          source: "VCB",
        }),
      enabled: Boolean(txCurrency && baseCurrency && txCurrency !== baseCurrency),
      retry: false,
      staleTime: 5 * 60 * 1000,
    })),
  });

  const rateSignature = foreignCurrencies
    .map((code, i) => `${code}:${queries[i]?.data?.rate ?? ""}`)
    .join("|");

  const rateByCurrency = useMemo(() => {
    const map = {};
    if (!rateSignature) return map;
    for (const pair of rateSignature.split("|")) {
      const [code, rate] = pair.split(":");
      if (code && rate) map[code] = rate;
    }
    return map;
  }, [rateSignature]);

  const isLoading = queries.some((q) => q.isLoading);

  return { rateByCurrency, isLoading };
}

function toTimestamp(dateStr, createdAtStr) {
  const createdTs = createdAtStr ? Date.parse(createdAtStr) : NaN;
  const dateTs = dateStr ? Date.parse(`${dateStr}T00:00:00`) : NaN;
  return {
    dateScore: Number.isNaN(dateTs) ? 0 : dateTs,
    createdScore: Number.isNaN(createdTs) ? 0 : createdTs,
  };
}

/**
 * Gộp song song tối đa 5 giao dịch thu/chi và 5 giao dịch chuyển khoản mới nhất,
 * sau đó sắp xếp giảm dần theo ngày giao dịch & thời điểm tạo và lấy đúng 5 mục đầu.
 */
export function useRecentActivity(limit = 5) {
  const txQuery = useTransactions({ offset: 0, limit });
  const transferQuery = useTransfers({ offset: 0, limit });

  const items = useMemo(() => {
    const txs = Array.isArray(txQuery.data) ? txQuery.data : [];
    const transfers = Array.isArray(transferQuery.data) ? transferQuery.data : [];

    const normalized = [];

    for (let i = 0; i < txs.length; i += 1) {
      const tx = txs[i];
      const scores = toTimestamp(tx.transaction_date, tx.created_at);
      normalized.push({
        id: `tx-${tx.id}`,
        rawId: tx.id,
        entryType: tx.kind === "income" ? "income" : "expense",
        transactionDate: tx.transaction_date,
        createdAt: tx.created_at,
        amount: tx.amount,
        accountId: tx.account_id,
        categoryId: tx.category_id,
        merchant: tx.merchant,
        description: tx.description,
        source: tx.source,
        ...scores,
      });
    }

    for (let i = 0; i < transfers.length; i += 1) {
      const tr = transfers[i];
      const scores = toTimestamp(tr.transaction_date, tr.created_at);
      normalized.push({
        id: `tr-${tr.id}`,
        rawId: tr.id,
        entryType: "transfer",
        transactionDate: tr.transaction_date,
        createdAt: tr.created_at,
        amount: tr.amount,
        toAmount: tr.to_amount,
        fromAccountId: tr.from_account_id,
        toAccountId: tr.to_account_id,
        purpose: tr.purpose,
        description: tr.description,
        ...scores,
      });
    }

    return normalized
      .toSorted((a, b) => {
        if (b.dateScore !== a.dateScore) return b.dateScore - a.dateScore;
        return b.createdScore - a.createdScore;
      })
      .slice(0, limit);
  }, [txQuery.data, transferQuery.data, limit]);

  const isLoading = txQuery.isLoading || transferQuery.isLoading;
  const isError = txQuery.isError || transferQuery.isError;
  const error = txQuery.error ?? transferQuery.error;
  const isFetching = txQuery.isFetching || transferQuery.isFetching;
  const dataUpdatedAt = Math.max(txQuery.dataUpdatedAt || 0, transferQuery.dataUpdatedAt || 0);

  function refetch() {
    if (txQuery.isError) txQuery.refetch();
    if (transferQuery.isError) transferQuery.refetch();
    if (!txQuery.isError && !transferQuery.isError) {
      txQuery.refetch();
      transferQuery.refetch();
    }
  }

  return {
    items,
    isLoading,
    isError,
    error,
    isFetching,
    dataUpdatedAt,
    refetch,
  };
}

/**
 * Chọn kỳ ngân sách đang áp dụng khớp với ngày hiện tại (ưu tiên kỳ theo tháng).
 */
export function useCurrentMonthBudget() {
  const todayISO = toISODate(new Date());
  const budgetsQuery = useBudgets({ status: "active" });

  const { matchedBudget, otherActiveCount } = useMemo(() => {
    const activeBudgets = Array.isArray(budgetsQuery.data) ? budgetsQuery.data : [];
    if (activeBudgets.length === 0) {
      return { matchedBudget: null, otherActiveCount: 0 };
    }

    const coveringToday = activeBudgets.filter(
      (b) => b.start_date <= todayISO && todayISO <= b.end_date
    );

    const monthlyMatch = coveringToday.find((b) => b.period_type === "monthly");
    const chosen = monthlyMatch ?? coveringToday[0] ?? null;

    return {
      matchedBudget: chosen,
      otherActiveCount: chosen ? activeBudgets.length - 1 : activeBudgets.length,
    };
  }, [budgetsQuery.data, todayISO]);

  const progressQuery = useBudgetProgress(matchedBudget?.id, Boolean(matchedBudget?.id));

  const isLoading =
    budgetsQuery.isLoading || (Boolean(matchedBudget?.id) && progressQuery.isLoading);
  const isError = budgetsQuery.isError || progressQuery.isError;
  const error = budgetsQuery.error ?? progressQuery.error;
  const isFetching = budgetsQuery.isFetching || progressQuery.isFetching;
  const dataUpdatedAt = Math.max(
    budgetsQuery.dataUpdatedAt || 0,
    progressQuery.dataUpdatedAt || 0
  );

  function refetch() {
    if (budgetsQuery.isError) budgetsQuery.refetch();
    if (matchedBudget?.id && progressQuery.isError) progressQuery.refetch();
    if (!budgetsQuery.isError && !progressQuery.isError) {
      budgetsQuery.refetch();
      if (matchedBudget?.id) progressQuery.refetch();
    }
  }

  return {
    budget: matchedBudget,
    progress: progressQuery.data ?? null,
    otherActiveCount,
    isLoading,
    isError,
    error,
    isFetching,
    dataUpdatedAt,
    refetch,
  };
}
