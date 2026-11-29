import { useMemo, useState } from "react";
import { useCategories } from "@/features/transactions";
import {
  Button,
  EmptyState,
  ErrorState,
  FormError,
  Modal,
  Select,
  Spinner,
} from "@/shared/components";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { ALERT_LEVEL_MAP } from "../constants";
import { budgetErrorMessage } from "../errorMessages";
import {
  useAddBudgetCategory,
  useBudget,
  useBudgetAlerts,
  useBudgetProgress,
  useDeleteBudgetCategory,
  useUpdateBudgetCategory,
} from "../hooks";

function CategoryProgressRow({
  budgetId,
  item,
  currency,
  onError,
}) {
  const [editing, setEditing] = useState(false);
  const [limitAmount, setLimitAmount] = useState(String(item.limit_amount));
  const [warnPercent, setWarnPercent] = useState(String(item.warn_percent));

  const updateMutation = useUpdateBudgetCategory();
  const deleteMutation = useDeleteBudgetCategory();

  const pct = Number(item.percent_used);
  const clamped = Math.min(100, Math.max(0, pct));

  let barColor = "bg-brand";
  if (item.is_exceeded) barColor = "bg-danger";
  else if (item.is_warning) barColor = "bg-expense";

  function handleSave(e) {
    e.preventDefault();
    const lim = Number(limitAmount);
    const warn = Number(warnPercent);
    if (!limitAmount || Number.isNaN(lim) || lim <= 0) {
      onError("Hạn mức danh mục phải lớn hơn 0.");
      return;
    }
    if (Number.isNaN(warn) || warn < 1 || warn > 100) {
      onError("Ngưỡng cảnh báo phải từ 1% đến 100%.");
      return;
    }
    onError("");
    updateMutation.mutate(
      {
        budgetId,
        categoryId: item.category_id,
        data: { limit_amount: String(limitAmount).trim(), warn_percent: warn },
      },
      {
        onSuccess: () => setEditing(false),
        onError: (err) => onError(budgetErrorMessage(err)),
      }
    );
  }

  function handleRemove() {
    onError("");
    deleteMutation.mutate(
      { budgetId, categoryId: item.category_id },
      { onError: (err) => onError(budgetErrorMessage(err)) }
    );
  }

  return (
    <div className="px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-ink-primary">{item.category_name}</span>
          {item.is_exceeded && (
            <span className="rounded-md border border-danger-border bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger">
              Vượt hạn mức
            </span>
          )}
          {!item.is_exceeded && item.is_warning && (
            <span className="rounded-md border border-warning-border bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
              Chạm ngưỡng {item.warn_percent}%
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setLimitAmount(String(item.limit_amount));
              setWarnPercent(String(item.warn_percent));
              setEditing((v) => !v);
            }}
          >
            {editing ? "Đóng" : "Sửa hạn mức"}
          </Button>
          <Button
            variant="danger-subtle"
            size="sm"
            loading={deleteMutation.isPending}
            onClick={handleRemove}
          >
            Gỡ
          </Button>
        </div>
      </div>

      <div className="mt-2 space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
          <span className="text-ink-secondary tabular-nums">
            Đã chi:{" "}
            <strong className="font-semibold text-ink-primary">
              {formatMoney(item.spent_amount, currency)}
            </strong>{" "}
            / {formatMoney(item.limit_amount, currency)} (cảnh báo ở {item.warn_percent}%)
          </span>

          <span className="font-semibold text-ink-primary tabular-nums">
            {pct.toFixed(1)}% • Còn {formatMoney(item.remaining_amount, currency)}
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${clamped}%` }}
          />
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-border bg-surface-subtle p-2.5"
        >
          <div className="min-w-40 flex-1">
            <label className="block text-[11px] font-medium text-ink-secondary">
              Hạn mức mới ({currency})
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={limitAmount}
              onChange={(e) => setLimitAmount(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary focus:border-brand focus:outline-none"
            />
          </div>
          <div className="w-28">
            <label className="block text-[11px] font-medium text-ink-secondary">
              Cảnh báo (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={warnPercent}
              onChange={(e) => setWarnPercent(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary focus:border-brand focus:outline-none"
            />
          </div>
          <Button type="submit" size="sm" loading={updateMutation.isPending}>
            Lưu
          </Button>
        </form>
      )}
    </div>
  );
}

export default function BudgetDetailModal({
  budgetId,
  currency = "VND",
  onClose,
}) {
  const [activeTab, setActiveTab] = useState("progress"); // "progress" | "alerts"
  const [newCatId, setNewCatId] = useState("");
  const [newLimit, setNewLimit] = useState("");
  const [newWarn, setNewWarn] = useState("80");
  const [actionError, setActionError] = useState("");

  const { data: budgetDetail } = useBudget(budgetId, Boolean(budgetId));
  const {
    data: progress,
    isLoading: loadingProgress,
    isError: isProgressError,
    error: progressError,
    refetch: refetchProgress,
  } = useBudgetProgress(budgetId, Boolean(budgetId));

  const {
    data: alerts = [],
    isLoading: loadingAlerts,
    isError: isAlertsError,
    error: alertsError,
    refetch: refetchAlerts,
  } = useBudgetAlerts(budgetId, Boolean(budgetId) && activeTab === "alerts");

  const { data: expenseCategories = [] } = useCategories({
    kind: "expense",
    includeInactive: true,
  });

  const addCatMutation = useAddBudgetCategory();

  const categoryMap = useMemo(
    () => Object.fromEntries(expenseCategories.map((c) => [c.id, c])),
    [expenseCategories]
  );

  // Ánh xạ budget_category_id (UUID) -> tên danh mục cho tab Lịch sử cảnh báo
  const budgetCategoryNameMap = useMemo(() => {
    const map = {};
    for (const bc of budgetDetail?.categories ?? []) {
      const cat = categoryMap[bc.category_id];
      map[bc.id] = cat ? `${cat.icon ? `${cat.icon} ` : ""}${cat.name}` : `Danh mục #${bc.category_id}`;
    }
    return map;
  }, [budgetDetail?.categories, categoryMap]);

  const allocatedIds = useMemo(
    () => new Set((progress?.categories ?? []).map((c) => c.category_id)),
    [progress?.categories]
  );

  const availableCategories = useMemo(
    () =>
      expenseCategories.filter((c) => c.is_active && !allocatedIds.has(c.id)),
    [expenseCategories, allocatedIds]
  );

  const allocatedSum = useMemo(
    () =>
      (progress?.categories ?? []).reduce(
        (acc, c) => acc + Number(c.limit_amount),
        0
      ),
    [progress?.categories]
  );

  function handleAddCategory(e) {
    e.preventDefault();
    setActionError("");
    if (!newCatId) {
      setActionError("Vui lòng chọn danh mục chi tiêu cần phân bổ.");
      return;
    }
    const lim = Number(newLimit);
    const warn = Number(newWarn);
    if (!newLimit || Number.isNaN(lim) || lim <= 0) {
      setActionError("Hạn mức phân bổ phải lớn hơn 0.");
      return;
    }
    if (Number.isNaN(warn) || warn < 1 || warn > 100) {
      setActionError("Ngưỡng cảnh báo phải từ 1% đến 100%.");
      return;
    }

    addCatMutation.mutate(
      {
        budgetId,
        data: {
          category_id: Number(newCatId),
          limit_amount: String(newLimit).trim(),
          warn_percent: warn,
        },
      },
      {
        onSuccess: () => {
          setNewCatId("");
          setNewLimit("");
          setNewWarn("80");
        },
        onError: (err) => setActionError(budgetErrorMessage(err)),
      }
    );
  }

  if (!budgetId) return null;

  return (
    <Modal
      title={progress ? `Ngân sách — ${progress.name}` : "Chi tiết ngân sách"}
      subtitle={
        progress
          ? `Kỳ áp dụng: ${formatDate(progress.start_date)} → ${formatDate(progress.end_date)}`
          : undefined
      }
      titleId="budget-detail-title"
      size="xl"
      onClose={onClose}
    >
      {/* KPI tổng thể */}
      {progress && (
        <div className="mb-4 grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <p className="text-xs text-ink-secondary">Tổng hạn mức kỳ</p>
            <p className="mt-1 text-lg font-semibold text-ink-primary tabular-nums">
              {formatMoney(progress.total_limit, currency)}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-ink-secondary">Tổng thực chi</p>
            <p className="mt-1 text-lg font-semibold text-expense tabular-nums">
              {formatMoney(progress.total_spent, currency)} (
              {Number(progress.overall_percent_used).toFixed(1)}%)
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-ink-secondary">Ngân sách còn lại</p>
            <p className="mt-1 text-lg font-semibold text-income tabular-nums">
              {formatMoney(progress.total_remaining, currency)}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-4 flex gap-4 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab("progress")}
          className={[
            "-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors",
            activeTab === "progress"
              ? "border-brand text-ink-primary"
              : "border-transparent text-ink-secondary hover:text-ink-primary",
          ].join(" ")}
        >
          Phân bổ & Tiến độ danh mục ({progress?.categories?.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("alerts")}
          className={[
            "-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors",
            activeTab === "alerts"
              ? "border-brand text-ink-primary"
              : "border-transparent text-ink-secondary hover:text-ink-primary",
          ].join(" ")}
        >
          Lịch sử cảnh báo
        </button>
      </div>

      <FormError message={actionError} />

      {activeTab === "progress" && (
        <div className="space-y-4">
          {loadingProgress && <Spinner label="Đang tính tiến độ chi tiêu..." />}

          {isProgressError && (
            <ErrorState
              message={budgetErrorMessage(progressError)}
              onRetry={() => refetchProgress()}
            />
          )}

          {!loadingProgress && !isProgressError && progress && (
            <>
              {/* Form thêm phân bổ danh mục */}
              {availableCategories.length > 0 && (
                <form
                  onSubmit={handleAddCategory}
                  className="rounded-xl border border-border bg-surface-subtle p-3.5"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-primary">
                      Thêm phân bổ danh mục chi tiêu
                    </span>
                    <span className="text-ink-secondary tabular-nums">
                      Dư địa phân bổ còn lại:{" "}
                      <strong>
                        {formatMoney(
                          Math.max(0, Number(progress.total_limit) - allocatedSum),
                          currency
                        )}
                      </strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <Select
                        size="sm"
                        label="Danh mục"
                        value={newCatId}
                        onChange={(e) => setNewCatId(e.target.value)}
                      >
                        <option value="">-- Chọn danh mục chi tiêu --</option>
                        {availableCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.icon ? `${c.icon} ` : ""}
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                        Hạn mức ({currency})
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        placeholder="Ví dụ: 3000000"
                        value={newLimit}
                        onChange={(e) => setNewLimit(e.target.value)}
                        className="h-8 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary focus:border-brand focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                        Cảnh báo (%)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={newWarn}
                        onChange={(e) => setNewWarn(e.target.value)}
                        className="h-8 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary focus:border-brand focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-1">
                      <Button
                        type="submit"
                        size="sm"
                        block
                        loading={addCatMutation.isPending}
                      >
                        Thêm
                      </Button>
                    </div>
                  </div>
                </form>
              )}

              {progress.categories.length === 0 ? (
                <EmptyState text="Kỳ ngân sách này chưa phân bổ hạn mức cho danh mục cụ thể nào." />
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                  {progress.categories.map((catItem) => (
                    <CategoryProgressRow
                      key={catItem.category_id}
                      budgetId={budgetId}
                      item={catItem}
                      currency={currency}
                      onError={setActionError}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === "alerts" && (
        <div>
          {loadingAlerts && <Spinner label="Đang tải sự kiện cảnh báo..." />}

          {isAlertsError && (
            <ErrorState
              message={budgetErrorMessage(alertsError)}
              onRetry={() => refetchAlerts()}
            />
          )}

          {!loadingAlerts && !isAlertsError && alerts.length === 0 && (
            <EmptyState text="Chưa có cảnh báo vượt ngưỡng nào được kích hoạt trong kỳ ngân sách này." />
          )}

          {!loadingAlerts && !isAlertsError && alerts.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Mức độ</th>
                    <th className="px-4 py-2.5">Danh mục</th>
                    <th className="px-4 py-2.5 text-right">Chi tiêu lúc kích hoạt</th>
                    <th className="px-4 py-2.5 text-right">Tỷ lệ đã dùng</th>
                    <th className="px-4 py-2.5 text-right">Thời điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {alerts.map((al) => {
                    const lv = ALERT_LEVEL_MAP[al.level] ?? {
                      label: al.level,
                      badgeClass:
                        "border-border bg-surface-subtle text-ink-secondary",
                    };
                    return (
                      <tr
                        key={al.id}
                        className="transition-colors hover:bg-surface-hover/50"
                      >
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${lv.badgeClass}`}
                          >
                            {lv.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-ink-primary">
                          {budgetCategoryNameMap[al.budget_category_id] ?? "Danh mục"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-expense tabular-nums">
                          {formatMoney(al.spent_amount, currency)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-medium text-ink-primary tabular-nums">
                          {Number(al.percent_used).toFixed(1)}%
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-ink-muted tabular-nums">
                          {formatDateTime(al.triggered_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
