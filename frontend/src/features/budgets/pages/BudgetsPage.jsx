import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "@/features/auth";
import {
  Button,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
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
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.015em] text-ink-primary sm:text-[32px]">
            Ngân sách
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Thiết lập hạn mức chi tiêu theo chu kỳ và nhận cảnh báo sớm khi chạm ngưỡng.
          </p>
        </div>

        <Button onClick={() => setFormState({ budget: null })}>
          <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
          <span>Tạo kỳ ngân sách</span>
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel="Lọc trạng thái ngân sách"
          size="sm"
          options={STATUS_TABS}
          value={statusFilter}
          onChange={(val) => setFilters({ status: val })}
        />

        <span className="rounded-full bg-brand-50 px-3.5 py-1.5 text-xs text-ink-secondary">
          Tiền tệ mặc định:{" "}
          <strong className="font-mono font-semibold text-ink-primary">
            {currency}
          </strong>
        </span>
      </div>

      {isLoading && <Spinner label="Đang tải danh sách kỳ ngân sách…" />}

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
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Tạo kỳ ngân sách đầu tiên</span>
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && budgets.length > 0 && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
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
