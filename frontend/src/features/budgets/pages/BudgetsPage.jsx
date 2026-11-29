import { useMemo, useState } from "react";
import { useAuth } from "@/features/auth";
import { Button, EmptyState, ErrorState, Spinner } from "@/shared/components";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import BudgetCard from "../components/BudgetCard";
import BudgetDetailModal from "../components/BudgetDetailModal";
import BudgetFormModal from "../components/BudgetFormModal";
import DeleteBudgetModal from "../components/DeleteBudgetModal";
import { budgetErrorMessage } from "../errorMessages";
import { useBudgets } from "../hooks";

const URL_DEFAULTS = {
  status: "active",
};

const STATUS_TABS = [
  { value: "active", label: "Đang áp dụng" },
  { value: "archived", label: "Đã lưu trữ" },
  { value: "all", label: "Tất cả" },
];

export default function BudgetsPage() {
  const { user } = useAuth();
  const currency = user?.default_currency ?? "VND";

  const [filters, setFilters] = useUrlFilters(URL_DEFAULTS);
  const statusFilter = filters.status || "active";

  const [formState, setFormState] = useState(null); // null | { budget: Budget | null }
  const [detailBudgetId, setDetailBudgetId] = useState(null);
  const [deletingBudget, setDeletingBudget] = useState(null);

  const queryParams = useMemo(
    () => ({
      status: statusFilter === "all" ? undefined : statusFilter,
    }),
    [statusFilter]
  );

  const {
    data: budgets = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useBudgets(queryParams);

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
            Ngân sách & Hạn mức chi tiêu
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Thiết lập hạn mức theo chu kỳ, phân bổ từng danh mục chi tiêu và nhận cảnh
            báo sớm khi chạm ngưỡng.
          </p>
        </div>

        <Button onClick={() => setFormState({ budget: null })}>
          + Tạo kỳ ngân sách
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilters({ status: tab.value })}
              className={[
                "inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                statusFilter === tab.value
                  ? "bg-brand-soft text-brand"
                  : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-ink-muted">
          Đơn vị tính theo tiền tệ mặc định: <strong>{currency}</strong>
        </p>
      </div>

      {isLoading && <Spinner label="Đang tải danh sách kỳ ngân sách..." />}

      {isError && (
        <ErrorState
          message={budgetErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && budgets.length === 0 && (
        <EmptyState
          text={
            statusFilter === "archived"
              ? "Chưa có kỳ ngân sách nào trong kho lưu trữ."
              : "Bạn chưa thiết lập kỳ ngân sách nào."
          }
          action={
            statusFilter !== "archived" && (
              <Button onClick={() => setFormState({ budget: null })}>
                Tạo kỳ ngân sách đầu tiên
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && budgets.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {budgets.map((budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              currency={currency}
              onViewDetail={(b) => setDetailBudgetId(b.id)}
              onEdit={(b) => setFormState({ budget: b })}
              onDelete={(b) => setDeletingBudget(b)}
            />
          ))}
        </div>
      )}

      {formState && (
        <BudgetFormModal
          budget={formState.budget}
          currency={currency}
          onClose={() => setFormState(null)}
        />
      )}

      {detailBudgetId && (
        <BudgetDetailModal
          budgetId={detailBudgetId}
          currency={currency}
          onClose={() => setDetailBudgetId(null)}
        />
      )}

      {deletingBudget && (
        <DeleteBudgetModal
          budget={deletingBudget}
          onClose={() => setDeletingBudget(null)}
        />
      )}
    </section>
  );
}
