import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, List, Plus } from "lucide-react";
import { useAuth } from "@/features/auth";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  Button,
  EmptyState,
  ErrorState,
  PageContainer,
  PageHeader,
  SegmentedControl,
  Spinner,
  StatTile,
} from "@/shared/components";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { sumDecimals } from "@/shared/lib/decimalMath";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import BudgetActiveWorkspace from "../components/BudgetActiveWorkspace";
import BudgetCard from "../components/BudgetCard";
import BudgetDetailModal from "../components/BudgetDetailModal";
import BudgetFormModal from "../components/BudgetFormModal";
import DeleteBudgetModal from "../components/DeleteBudgetModal";
import { budgetErrorMessage } from "../errorMessages";
import { useBudgets } from "../hooks";

const URL_DEFAULTS = {
  status: "active",
};

export default function BudgetsPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";
  const currency = user?.default_currency ?? "VND";

  const statusTabs = useMemo(
    () => [
      { value: "active", label: isEn ? "Active" : "Đang áp dụng" },
      { value: "archived", label: isEn ? "Archived" : "Đã lưu trữ" },
      { value: "all", label: isEn ? "All" : "Tất cả" },
    ],
    [isEn]
  );

  const [filters, setFilters] = useUrlFilters(URL_DEFAULTS);
  const statusFilter = filters.status || "active";

  const [viewMode, setViewMode] = useState("workspace"); // "workspace" | "grid"
  const [selectedBudgetId, setSelectedBudgetId] = useState(null);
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

  const activeBudgetIndex = useMemo(() => {
    if (budgets.length === 0) return -1;
    if (selectedBudgetId) {
      const idx = budgets.findIndex((b) => b.id === selectedBudgetId);
      if (idx !== -1) return idx;
    }
    return 0;
  }, [budgets, selectedBudgetId]);

  const activeBudget = activeBudgetIndex >= 0 ? budgets[activeBudgetIndex] : null;

  const budgetSummary = useMemo(() => {
    const totalPlanned = sumDecimals(budgets.map((b) => b.total_limit));
    const totalCategories = budgets.reduce(
      (sum, b) => sum + (b.categories?.length ?? 0),
      0
    );
    return {
      count: budgets.length,
      totalPlanned,
      totalCategories,
    };
  }, [budgets]);

  return (
    <PageContainer as="section" className="space-y-6">
      <PageHeader
        title={isEn ? "Budgets" : "Ngân sách"}
        subtitle={
          isEn
            ? "Plan spending limits by cycle, monitor category progress, and track threshold alerts."
            : "Lập kế hoạch hạn mức chi tiêu theo chu kỳ, theo dõi từng danh mục và nhận cảnh báo sớm."
        }
        actions={
          <Button onClick={() => setFormState({ budget: null })}>
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            <span>{isEn ? "Create budget" : "Tạo kỳ ngân sách"}</span>
          </Button>
        }
        tabs={
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              ariaLabel={isEn ? "Filter budget status" : "Lọc trạng thái ngân sách"}
              size="sm"
              options={statusTabs}
              value={statusFilter}
              onChange={(val) => {
                setSelectedBudgetId(null);
                setFilters({ status: val });
              }}
            />

            {budgets.length > 0 && (
              <div
                role="group"
                aria-label={isEn ? "Budget view mode" : "Chế độ xem ngân sách"}
                className="inline-flex h-10 items-center rounded-[12px] border border-border bg-surface-2 p-1"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("workspace")}
                  aria-pressed={viewMode === "workspace"}
                  className={[
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-semibold transition-colors",
                    viewMode === "workspace"
                      ? "bg-surface-1 text-ink-primary shadow-xs ring-1 ring-border"
                      : "text-ink-muted hover:text-ink-primary",
                  ].join(" ")}
                >
                  <List className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "Workspace" : "Chi tiết kỳ"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-pressed={viewMode === "grid"}
                  className={[
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-semibold transition-colors",
                    viewMode === "grid"
                      ? "bg-surface-1 text-ink-primary shadow-xs ring-1 ring-border"
                      : "text-ink-muted hover:text-ink-primary",
                  ].join(" ")}
                >
                  <LayoutGrid className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "All periods" : "Tất cả kỳ"}</span>
                </button>
              </div>
            )}
          </div>
        }
        meta={
          <span className="rounded-[10px] border border-border bg-surface-1 px-3.5 py-1.5 text-xs text-ink-secondary">
            {isEn ? "Default currency:" : "Tiền tệ mặc định:"}{" "}
            <strong className="font-mono font-semibold text-ink-primary">
              {currency}
            </strong>
          </span>
        }
      />

      {isLoading && (
        <Spinner label={isEn ? "Loading budgets…" : "Đang tải danh sách kỳ ngân sách…"} />
      )}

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
              ? isEn
                ? "No archived budgets yet."
                : "Chưa có kỳ ngân sách nào trong kho lưu trữ."
              : isEn
                ? "You haven't set up any budget periods yet."
                : "Bạn chưa thiết lập kỳ ngân sách nào."
          }
          action={
            statusFilter !== "archived" && (
              <Button onClick={() => setFormState({ budget: null })}>
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>
                  {isEn ? "Create first budget" : "Tạo kỳ ngân sách đầu tiên"}
                </span>
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && budgets.length > 0 && viewMode === "workspace" && activeBudget && (
        <div className="space-y-5">
          {/* Period Navigator Bar */}
          {budgets.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-surface-1 px-4 py-3 shadow-2xs">
              <Button
                variant="secondary"
                size="sm"
                disabled={activeBudgetIndex <= 0}
                onClick={() => setSelectedBudgetId(budgets[activeBudgetIndex - 1].id)}
              >
                <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>{isEn ? "Previous" : "Kỳ trước"}</span>
              </Button>

              <select
                aria-label={isEn ? "Select budget period" : "Chọn kỳ ngân sách"}
                value={activeBudget.id}
                onChange={(e) => setSelectedBudgetId(e.target.value)}
                className="h-9 max-w-full rounded-[10px] border border-border bg-surface-2 px-3 text-xs font-semibold text-ink-primary focus:border-border-focus focus:bg-surface-1 focus:outline-none sm:text-sm"
              >
                {budgets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({formatDate(b.start_date)} – {formatDate(b.end_date)})
                  </option>
                ))}
              </select>

              <Button
                variant="secondary"
                size="sm"
                disabled={activeBudgetIndex >= budgets.length - 1}
                onClick={() => setSelectedBudgetId(budgets[activeBudgetIndex + 1].id)}
              >
                <span>{isEn ? "Next" : "Kỳ sau"}</span>
                <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </Button>
            </div>
          )}

          <BudgetActiveWorkspace
            budget={activeBudget}
            currency={currency}
            onEditBudget={(b) => setFormState({ budget: b })}
            onDeleteBudget={(b) => setDeletingBudget(b)}
          />
        </div>
      )}

      {!isLoading && !isError && budgets.length > 0 && viewMode === "grid" && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatTile
              label={isEn ? "Budget periods" : "Số kỳ ngân sách"}
              value={budgetSummary.count}
              sub={
                statusFilter === "active"
                  ? isEn
                    ? "Currently active"
                    : "Đang áp dụng"
                  : statusFilter === "archived"
                    ? isEn
                      ? "Archived periods"
                      : "Đã lưu trữ"
                    : isEn
                      ? "All periods"
                      : "Tất cả kỳ"
              }
            />
            <StatTile
              label={isEn ? "Total planned limit" : "Tổng hạn mức kế hoạch"}
              value={formatMoney(budgetSummary.totalPlanned, "VND")}
              sub={isEn ? "Combined limit across listed budgets" : "Tổng hạn mức các kỳ đang hiển thị"}
            />
            <StatTile
              label={isEn ? "Allocated categories" : "Danh mục đã phân bổ"}
              value={budgetSummary.totalCategories}
              sub={isEn ? "Monitored with early threshold alerts" : "Theo dõi cảnh báo sớm theo ngưỡng"}
            />
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-5">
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
        </>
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
    </PageContainer>
  );
}
