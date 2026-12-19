import { useMemo, useState } from "react";
import { AlertTriangle, Bell, Check, Plus, XCircle } from "lucide-react";
import { useCategories } from "@/features/transactions";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormError,
  Modal,
  MoneyInput,
  ProgressBar,
  SegmentedControl,
  Select,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import {
  BASE_ENTITY_CURRENCY,
  convertAmountDecimal,
  useEntityFxRate,
} from "@/shared/lib/fxConversion";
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
  originalCurrency,
  canConvert,
  formatConverted,
  isEn,
  onError,
}) {
  const [editing, setEditing] = useState(false);
  const [limitAmount, setLimitAmount] = useState(String(item.limit_amount));
  const [warnPercent, setWarnPercent] = useState(String(item.warn_percent));

  const updateMutation = useUpdateBudgetCategory();
  const deleteMutation = useDeleteBudgetCategory();

  const pct = Number(item.percent_used);
  const barStatus = item.is_exceeded
    ? "danger"
    : item.is_warning
      ? "warning"
      : "brand";

  function handleSave(e) {
    e.preventDefault();
    const lim = Number(limitAmount);
    const warn = Number(warnPercent);
    if (!limitAmount || Number.isNaN(lim) || lim <= 0) {
      onError(
        isEn
          ? "Category limit must be greater than 0."
          : "Hạn mức danh mục phải lớn hơn 0."
      );
      return;
    }
    if (Number.isNaN(warn) || warn < 1 || warn > 100) {
      onError(
        isEn
          ? "Alert threshold must be between 1% and 100%."
          : "Ngưỡng cảnh báo phải từ 1% đến 100%."
      );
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
    <div className="rounded-[10px] border border-border-soft bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink-primary">
            {item.category_name}
          </span>
          {item.is_exceeded ? (
            <Badge variant="danger" icon={<XCircle strokeWidth={2} />}>
              {isEn ? "Exceeded" : "Vượt hạn mức"}
            </Badge>
          ) : item.is_warning ? (
            <Badge variant="warning" icon={<AlertTriangle strokeWidth={2} />}>
              {isEn ? `Warning ${item.warn_percent}%` : `Chạm ngưỡng ${item.warn_percent}%`}
            </Badge>
          ) : (
            <Badge variant="income" icon={<Check strokeWidth={2.2} />}>
              {isEn ? "On track" : "Ổn"}
            </Badge>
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
            {editing ? (isEn ? "Close" : "Đóng") : isEn ? "Edit" : "Sửa"}
          </Button>
          <Button
            variant="danger-subtle"
            size="sm"
            loading={deleteMutation.isPending}
            onClick={handleRemove}
          >
            {isEn ? "Remove" : "Gỡ"}
          </Button>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <ProgressBar
          value={pct}
          status={barStatus}
          ariaLabel={`${item.category_name}`}
        />

        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
          <span className="text-ink-secondary">
            {isEn ? "Spent:" : "Đã chi:"}{" "}
            <strong className="font-semibold text-ink-primary">
              {canConvert ? "≈ " : ""}
              {formatConverted(item.spent_amount)}
            </strong>{" "}
            / {formatConverted(item.limit_amount)} (
            {isEn ? `alert ${item.warn_percent}%` : `cảnh báo ${item.warn_percent}%`})
            {canConvert && (
              <span className="ml-1.5 text-[11px] text-ink-muted">
                ({formatMoney(item.spent_amount, originalCurrency)} /{" "}
                {formatMoney(item.limit_amount, originalCurrency)})
              </span>
            )}
          </span>

          <span className="font-semibold text-ink-primary">
            {pct.toFixed(1)}% · {isEn ? "Left" : "Còn"} {formatConverted(item.remaining_amount)}
          </span>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="mt-3.5 flex flex-wrap items-end gap-2.5 rounded-[10px] border border-border-soft bg-shell p-3"
        >
          <div className="min-w-44 flex-1">
            <MoneyInput
              compact
              label={
                isEn
                  ? `New limit (${originalCurrency})`
                  : `Hạn mức mới (${originalCurrency})`
              }
              currency={originalCurrency}
              containerClassName="mb-0"
              value={limitAmount}
              onChange={(e) => setLimitAmount(e.target.value)}
            />
          </div>
          <div className="w-28">
            <label
              htmlFor={`budget-detail-warn-${item.category_id}`}
              className="block text-xs font-medium text-ink-secondary"
            >
              {isEn ? "Alert (%)" : "Cảnh báo (%)"}
            </label>
            <input
              id={`budget-detail-warn-${item.category_id}`}
              type="number"
              min="1"
              max="100"
              value={warnPercent}
              onChange={(e) => setWarnPercent(e.target.value)}
              className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3.5 text-xs text-ink-primary focus:bg-shell focus:border-border-focus focus:outline-none"
            />
          </div>
          <Button type="submit" size="sm" loading={updateMutation.isPending}>
            {isEn ? "Save" : "Lưu"}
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

  const budgetCategoryNameMap = useMemo(() => {
    const map = {};
    for (const bc of budgetDetail?.categories ?? []) {
      const cat = categoryMap[bc.category_id];
      map[bc.id] = cat ? cat.name : `Danh mục #${bc.category_id}`;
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
      setActionError(
        isEn
          ? "Please select an expense category to allocate."
          : "Vui lòng chọn danh mục chi tiêu cần phân bổ."
      );
      return;
    }
    const lim = Number(newLimit);
    const warn = Number(newWarn);
    if (!newLimit || Number.isNaN(lim) || lim <= 0) {
      setActionError(
        isEn
          ? "Allocation limit must be greater than 0."
          : "Hạn mức phân bổ phải lớn hơn 0."
      );
      return;
    }
    if (Number.isNaN(warn) || warn < 1 || warn > 100) {
      setActionError(
        isEn
          ? "Alert threshold must be between 1% and 100%."
          : "Ngưỡng cảnh báo phải từ 1% đến 100%."
      );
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

  const { lang } = useI18n();
  const isEn = lang === "en";
  const { originalCurrency, needsConversion, rate } = useEntityFxRate(
    currency,
    BASE_ENTITY_CURRENCY
  );
  const canConvert = needsConversion && Boolean(rate);
  const formatConverted = (val) => {
    if (!canConvert) return formatMoney(val, originalCurrency);
    const converted = convertAmountDecimal(val, originalCurrency, currency, rate);
    return formatMoney(converted ?? val, converted !== null ? currency : originalCurrency);
  };

  if (!budgetId) return null;

  return (
    <Modal
      title={
        progress
          ? isEn
            ? `Budget — ${progress.name}`
            : `Ngân sách — ${progress.name}`
          : isEn
            ? "Budget details"
            : "Chi tiết ngân sách"
      }
      subtitle={
        progress
          ? `${isEn ? "Period:" : "Kỳ áp dụng:"} ${formatDate(progress.start_date)} – ${formatDate(progress.end_date)}`
          : undefined
      }
      titleId="budget-detail-title"
      size="xl"
      onClose={onClose}
    >
      {progress && (
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[10px] border border-border border-t-2 border-t-brand-500 bg-kpi-lavender px-4 py-3.5">
            <p className="text-xs font-medium text-ink-secondary">
              {isEn ? "Total period limit" : "Tổng hạn mức kỳ"}
            </p>
            <p className="mt-1 text-lg font-semibold text-ink-primary tabular-nums">
              {canConvert ? "≈ " : ""}
              {formatConverted(progress.total_limit)}
            </p>
            {canConvert && (
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {isEn ? "Orig:" : "Gốc:"} {formatMoney(progress.total_limit, originalCurrency)}
              </p>
            )}
          </div>
          <div className="rounded-[10px] border border-border border-t-2 border-t-expense bg-kpi-peach px-4 py-3.5">
            <p className="text-xs font-medium text-ink-secondary">
              {isEn ? "Total spent" : "Tổng thực chi"}
            </p>
            <p className="mt-1 text-lg font-semibold text-expense tabular-nums">
              {canConvert ? "≈ " : ""}
              {formatConverted(progress.total_spent)} (
              {Number(progress.overall_percent_used).toFixed(1)}%)
            </p>
            {canConvert && (
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {isEn ? "Orig:" : "Gốc:"} {formatMoney(progress.total_spent, originalCurrency)}
              </p>
            )}
          </div>
          <div className="rounded-[10px] border border-border border-t-2 border-t-income bg-kpi-mint px-4 py-3.5">
            <p className="text-xs font-medium text-ink-secondary">
              {isEn ? "Remaining budget" : "Ngân sách còn lại"}
            </p>
            <p className="mt-1 text-lg font-semibold text-income tabular-nums">
              {canConvert ? "≈ " : ""}
              {formatConverted(progress.total_remaining)}
            </p>
            {canConvert && (
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {isEn ? "Orig:" : "Gốc:"}{" "}
                {formatMoney(progress.total_remaining, originalCurrency)}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mb-5">
        <SegmentedControl
          ariaLabel={isEn ? "Budget details tabs" : "Nội dung chi tiết ngân sách"}
          size="sm"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: "progress",
              label: isEn ? "Allocation & Progress" : "Phân bổ & Tiến độ",
              count: progress?.categories?.length ?? 0,
            },
            { value: "alerts", label: isEn ? "Alert History" : "Nhật ký cảnh báo" },
          ]}
        />
      </div>

      <FormError message={actionError} />

      {activeTab === "progress" && (
        <div className="space-y-4">
          {loadingProgress && (
            <Spinner
              label={isEn ? "Calculating spending progress…" : "Đang tính tiến độ chi tiêu…"}
            />
          )}

          {isProgressError && (
            <ErrorState
              message={budgetErrorMessage(progressError)}
              onRetry={() => refetchProgress()}
            />
          )}

          {!loadingProgress && !isProgressError && progress && (
            <>
              {availableCategories.length > 0 && (
                <form
                  onSubmit={handleAddCategory}
                  className="rounded-[10px] border border-brand-border bg-brand-50 p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-primary">
                      {isEn ? "Add category allocation" : "Thêm phân bổ danh mục chi tiêu"}
                    </span>
                    <span className="text-ink-secondary tabular-nums">
                      {isEn ? "Unallocated:" : "Dư địa còn lại:"}{" "}
                      <strong className="font-semibold text-ink-primary">
                        {canConvert ? "≈ " : ""}
                        {formatConverted(
                          Math.max(0, Number(progress.total_limit) - allocatedSum)
                        )}
                      </strong>
                      {canConvert && (
                        <span className="ml-1 text-[11px] text-ink-muted">
                          (
                          {formatMoney(
                            Math.max(0, Number(progress.total_limit) - allocatedSum),
                            originalCurrency
                          )}
                          )
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <Select
                        size="sm"
                        label={isEn ? "Category" : "Danh mục"}
                        className="bg-shell"
                        value={newCatId}
                        onChange={(e) => setNewCatId(e.target.value)}
                      >
                        <option value="">
                          {isEn ? "-- Select category --" : "-- Chọn danh mục --"}
                        </option>
                        {availableCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="sm:col-span-3">
                      <MoneyInput
                        compact
                        label={
                          isEn
                            ? `Limit (${originalCurrency})`
                            : `Hạn mức (${originalCurrency})`
                        }
                        currency={originalCurrency}
                        containerClassName="mb-0"
                        placeholder={isEn ? "e.g. 3000000" : "Ví dụ: 3000000"}
                        value={newLimit}
                        onChange={(e) => setNewLimit(e.target.value)}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                        {isEn ? "Alert (%)" : "Cảnh báo (%)"}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={newWarn}
                        onChange={(e) => setNewWarn(e.target.value)}
                        className="h-9 w-full rounded-[10px] border border-border bg-shell px-3.5 text-xs text-ink-primary focus:border-border-focus focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Button
                        type="submit"
                        size="sm"
                        block
                        loading={addCatMutation.isPending}
                      >
                        <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>{isEn ? "Add" : "Thêm"}</span>
                      </Button>
                    </div>
                  </div>
                </form>
              )}

              {progress.categories.length === 0 ? (
                <EmptyState
                  text={
                    isEn
                      ? "No category limits allocated for this budget period yet."
                      : "Kỳ ngân sách này chưa phân bổ hạn mức cho danh mục cụ thể nào."
                  }
                />
              ) : (
                <div className="space-y-3">
                  {progress.categories.map((catItem) => (
                    <CategoryProgressRow
                      key={catItem.category_id}
                      budgetId={budgetId}
                      item={catItem}
                      currency={currency}
                      originalCurrency={originalCurrency}
                      canConvert={canConvert}
                      formatConverted={formatConverted}
                      isEn={isEn}
                      onError={setActionError}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Nhật ký cảnh báo dạng timeline dọc */}
      {activeTab === "alerts" && (
        <div>
          {loadingAlerts && (
            <Spinner
              label={isEn ? "Loading alert events…" : "Đang tải sự kiện cảnh báo…"}
            />
          )}

          {isAlertsError && (
            <ErrorState
              message={budgetErrorMessage(alertsError)}
              onRetry={() => refetchAlerts()}
            />
          )}

          {!loadingAlerts && !isAlertsError && alerts.length === 0 && (
            <EmptyState
              icon={<Bell className="size-5" strokeWidth={1.75} />}
              text={
                isEn
                  ? "No threshold alerts triggered in this budget period."
                  : "Chưa có cảnh báo vượt ngưỡng nào trong kỳ ngân sách này."
              }
            />
          )}

          {!loadingAlerts && !isAlertsError && alerts.length > 0 && (
            <ol className="relative space-y-4 pl-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-brand-100">
              {alerts.map((al) => {
                const isExceeded = al.level === "exceeded";
                return (
                  <li key={al.id} className="relative">
                    <span
                      className={[
                        "absolute -left-6 top-3.5 flex size-6 items-center justify-center rounded-full ring-4 ring-shell",
                        isExceeded
                          ? "bg-danger text-white"
                          : "bg-warning-bg text-warning",
                      ].join(" ")}
                      aria-hidden="true"
                    >
                      {isExceeded ? (
                        <XCircle className="size-3.5" strokeWidth={2} />
                      ) : (
                        <AlertTriangle className="size-3.5" strokeWidth={2} />
                      )}
                    </span>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border-soft bg-surface px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink-primary">
                            {budgetCategoryNameMap[al.budget_category_id] ??
                              (isEn ? "Category" : "Danh mục")}
                          </span>
                          <Badge variant={isExceeded ? "danger" : "warning"}>
                            {isExceeded
                              ? isEn
                                ? "Exceeded"
                                : "Vượt hạn mức"
                              : isEn
                                ? "Near limit"
                                : "Sắp chạm trần"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-ink-muted tabular-nums">
                          {formatDateTime(al.triggered_at)}
                        </p>
                      </div>

                      <div className="text-right tabular-nums">
                        <p className="text-sm font-semibold text-expense">
                          {canConvert ? "≈ " : ""}
                          {formatConverted(al.spent_amount)}
                        </p>
                        {canConvert && (
                          <p className="text-[11px] text-ink-muted">
                            {formatMoney(al.spent_amount, originalCurrency)}
                          </p>
                        )}
                        <p className="text-xs text-ink-secondary">
                          {isEn ? "Used" : "Đã dùng"} {Number(al.percent_used).toFixed(1)}%
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-border-soft pt-4">
        <Button variant="secondary" onClick={onClose}>
          {isEn ? "Close" : "Đóng"}
        </Button>
      </div>
    </Modal>
  );
}
