import { memo, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PieChart } from "lucide-react";
import { Avatar, SegmentedControl } from "@/shared/components";
import { DonutBreakdownChart } from "@/shared/components/charts";
import { useI18n } from "@/shared/i18n/i18nContext";
import { translateCategoryName } from "@/shared/lib/categoryLabels";
import { SectionCard, SectionErrorBlock } from "./SectionCard";

function getAccountKindLabel(kind, isEn) {
  const map = {
    cash: isEn ? "Cash" : "Tiền mặt",
    bank: isEn ? "Bank" : "Ngân hàng",
    e_wallet: isEn ? "E-wallet" : "Ví điện tử",
    savings: isEn ? "Savings" : "Tiết kiệm",
    credit_card: isEn ? "Credit card" : "Thẻ tín dụng",
  };
  return map[kind] || (isEn ? "Other account" : "Tài khoản khác");
}

function getExpenseItemLabel(item, isEn) {
  if (item.key === "__other__") {
    return isEn ? "Other categories" : "Danh mục khác";
  }
  if (item.key === "__goal__") {
    return isEn ? "Goal contribution" : "Trích quỹ mục tiêu";
  }
  if (item.key === "__uncategorized__") {
    return isEn ? "Uncategorized" : "Chưa phân loại";
  }
  return translateCategoryName(item.label, item.code, isEn ? "en" : "vi") || (isEn ? "Other" : "Khác");
}

function AllocationSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-5 px-6 pb-6 pt-2 sm:flex-row"
      aria-busy="true"
      aria-label="Đang tải biểu đồ cơ cấu"
    >
      <div className="size-[188px] shrink-0 rounded-full skeleton-shimmer" />
      <div className="w-full flex-1 space-y-2.5">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-8 w-full rounded-[8px] skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}

const AllocationChartSection = memo(function AllocationChartSection({
  expenseBreakdown,
  assetAllocation,
  currency = "VND",
  monthLabel = "",
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const isEn = lang === "en";
  const [mode, setMode] = useState("expense");

  const normalizedExpense = useMemo(() => {
    const rawItems = Array.isArray(expenseBreakdown?.items)
      ? expenseBreakdown.items
      : [];
    const totalDecimal = String(expenseBreakdown?.total_base ?? "0.00");
    const items = rawItems.map((entry) => ({
      id: entry.key,
      categoryId: entry.category_id ?? null,
      label: getExpenseItemLabel(entry, isEn),
      amountDecimal: String(entry.amount_base ?? "0.00"),
      percent: Number(entry.percent ?? 0),
    }));
    return {
      items,
      totalDecimal,
      hasData: Number(totalDecimal) > 0 && items.length > 0,
    };
  }, [expenseBreakdown, isEn]);

  const normalizedAssets = useMemo(() => {
    const rawItems = Array.isArray(assetAllocation?.items)
      ? assetAllocation.items
      : [];
    const totalDecimal = String(assetAllocation?.total_base ?? "0.00");
    const items = rawItems.map((entry) => ({
      id: entry.kind,
      label: getAccountKindLabel(entry.kind, isEn),
      amountDecimal: String(entry.amount_base ?? "0.00"),
      percent: Number(entry.percent ?? 0),
    }));
    return {
      items,
      totalDecimal,
      hasData: Number(totalDecimal) > 0 && items.length > 0,
    };
  }, [assetAllocation, isEn]);

  const isExpenseMode = mode === "expense";
  const activeBreakdown = isExpenseMode ? normalizedExpense : normalizedAssets;

  const title = isExpenseMode
    ? isEn
      ? "Expense Breakdown"
      : "Cơ cấu chi tiêu"
    : isEn
      ? "Asset Allocation"
      : "Phân bổ tài sản";
  const subtitle = isExpenseMode
    ? isEn
      ? `By category in ${monthLabel || "this month"} (${currency})`
      : `Theo danh mục trong ${monthLabel || "tháng này"} (${currency})`
    : isEn
      ? `Positive assets by wallet type (${currency})`
      : `Tài sản dương theo loại ví (quy đổi ${currency})`;

  function handleSliceSelect(slice) {
    if (isExpenseMode) {
      if (slice.categoryId) {
        navigate(`/transactions?kind=expense&category_id=${slice.categoryId}`);
      } else {
        navigate("/transactions?kind=expense");
      }
    } else if (slice.id) {
      navigate(`/accounts?kind=${slice.id}`);
    }
  }

  return (
    <SectionCard
      title={title}
      subtitle={subtitle}
      className="h-full"
      headerRight={
        <SegmentedControl
          size="sm"
          options={[
            { value: "expense", label: isEn ? "Expense" : "Chi tiêu" },
            { value: "assets", label: isEn ? "Assets" : "Tài sản" },
          ]}
          value={mode}
          onChange={setMode}
          ariaLabel={isEn ? "Financial breakdown view" : "Chế độ xem cơ cấu tài chính"}
        />
      }
    >
      {isLoading ? (
        <AllocationSkeleton />
      ) : isError ? (
        <SectionErrorBlock message={errorMessage} onRetry={onRetry} />
      ) : !activeBreakdown.hasData ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <Avatar
            icon={<PieChart strokeWidth={1.75} />}
            tone="brand"
            size="lg"
          />
          <p className="mt-3 text-sm font-medium text-ink-primary">
            {isExpenseMode
              ? isEn
                ? `No expenses in ${currency} this month`
                : `Chưa có khoản chi bằng ${currency} trong tháng này`
              : isEn
                ? "No wallets with positive balance yet"
                : "Chưa có ví nào có số dư dương"}
          </p>
          <p className="mt-1 max-w-xs text-[13px] text-ink-muted">
            {isExpenseMode
              ? isEn
                ? "Expense breakdown by category will appear automatically once you record expenses."
                : "Tỷ trọng chi tiêu theo từng danh mục sẽ tự động tổng hợp khi có phát sinh."
              : isEn
                ? "Add balance to cash, bank, or savings wallets to see your allocation."
                : "Thêm số dư vào ví tiền mặt, ngân hàng hoặc tiết kiệm để xem tỷ lệ phân bổ."}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col px-6 pb-6 pt-2">
          <DonutBreakdownChart
            items={activeBreakdown.items}
            totalDecimal={activeBreakdown.totalDecimal}
            totalLabel={
              isExpenseMode
                ? isEn
                  ? "Total expense"
                  : "Tổng chi"
                : isEn
                  ? "Total assets"
                  : "Tài sản dương"
            }
            currency={currency}
            onSelectSlice={handleSliceSelect}
          />
        </div>
      )}
    </SectionCard>
  );
});

export default AllocationChartSection;
