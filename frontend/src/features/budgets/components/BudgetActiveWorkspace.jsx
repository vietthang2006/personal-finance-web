import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  Pencil,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { useCategories } from "@/features/transactions";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormError,
  MoneyInput,
  ProgressBar,
  RadialGauge,
  SegmentedControl,
  Select,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { getCategoryVisual } from "@/shared/lib/categoryColors";
import { centsToDecimalString, decimalToCents } from "@/shared/lib/decimalMath";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import {
  BASE_ENTITY_CURRENCY,
  convertAmountDecimal,
  useEntityFxRate,
} from "@/shared/lib/fxConversion";
import { PERIOD_TYPE_MAP } from "../constants";
import { budgetErrorMessage } from "../errorMessages";
import {
  useAddBudgetCategory,
  useBudget,
  useBudgetAlerts,
  useBudgetProgress,
  useDeleteBudgetCategory,
  useUpdateBudgetCategory,
} from "../hooks";

const PERIOD_TYPE_EN = {
  monthly: "Monthly",
  weekly: "Weekly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  custom: "Custom",
};

function BudgetCategoryRow({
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

  const pct = Number(item.percent_used ?? 0);
  const barStatus = item.is_exceeded
    ? "danger"
    : item.is_warning
      ? "warning"
      : "brand";
  const visual = getCategoryVisual(item.category_name);
  const CatIcon = visual.Icon;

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

  return (
    <div className="px-4 py-4 transition-colors hover:bg-surface-2/60 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            style={{
              backgroundColor: visual.bg,
              borderColor: visual.border,
              color: visual.hex,
            }}
            className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border"
            aria-hidden="true"
          >
            <CatIcon className="size-4" strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-ink-primary">
                {item.category_name}
              </span>
              {item.is_exceeded ? (
                <Badge variant="danger" icon={<XCircle strokeWidth={2} />}>
                  {isEn ? "Exceeded" : "Vượt hạn mức"}
                </Badge>
              ) : item.is_warning ? (
                <Badge variant="warning" icon={<AlertTriangle strokeWidth={2} />}>
                  {isEn ? `Warning ${item.warn_percent}%` : `Chạm ${item.warn_percent}%`}
                </Badge>
              ) : (
                <Badge variant="income" icon={<Check strokeWidth={2.2} />}>
                  {isEn ? "On track" : "Ổn"}
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              {pct.toFixed(1)}% ·{" "}
              {isEn
                ? `Alert at ${item.warn_percent}%`
                : `Cảnh báo ở ${item.warn_percent}%`}
            </p>
          </div>
        </div>

        {/* Planned / Actual / Remaining + Actions */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="grid grid-cols-3 gap-4 text-right text-xs tabular-nums">
            <div>
              <p className="text-[11px] text-ink-muted">{isEn ? "Planned" : "Kế hoạch"}</p>
              <p className="mt-0.5 font-semibold text-ink-primary">
                {formatConverted(item.limit_amount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">{isEn ? "Actual" : "Thực chi"}</p>
              <p className="mt-0.5 font-semibold text-ink-primary">
                {canConvert ? "≈ " : ""}
                {formatConverted(item.spent_amount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">{isEn ? "Remaining" : "Còn lại"}</p>
              <p
                className={[
                  "mt-0.5 font-semibold",
                  Number(item.remaining_amount) < 0 ? "text-expense" : "text-income",
                ].join(" ")}
              >
                {formatConverted(item.remaining_amount)}
              </p>
            </div>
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
              onClick={() => {
                onError("");
                deleteMutation.mutate(
                  { budgetId, categoryId: item.category_id },
                  { onError: (err) => onError(budgetErrorMessage(err)) }
                );
              }}
            >
              {isEn ? "Remove" : "Gỡ"}
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-3">
        <ProgressBar
          value={pct}
          status={barStatus}
          paceMarker={Number(item.warn_percent) || undefined}
          paceLabel={
            isEn
              ? `Alert threshold: ${item.warn_percent}%`
              : `Ngưỡng cảnh báo: ${item.warn_percent}%`
          }
          ariaLabel={`${item.category_name} ${pct.toFixed(1)}%`}
        />
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="mt-3.5 flex flex-wrap items-end gap-2.5 rounded-[12px] border border-border bg-surface-2 p-3.5"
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
              htmlFor={`budget-warn-edit-${item.category_id}`}
              className="block text-xs font-medium text-ink-secondary"
            >
              {isEn ? "Alert (%)" : "Cảnh báo (%)"}
            </label>
            <input
              id={`budget-warn-edit-${item.category_id}`}
              type="number"
              min="1"
              max="100"
              value={warnPercent}
              onChange={(e) => setWarnPercent(e.target.value)}
              className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface-1 px-3 text-xs text-ink-primary focus:border-border-focus focus:outline-none"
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

export default function BudgetActiveWorkspace({
  budget,
  currency = "VND",
  onEditBudget,
  onDeleteBudget,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [tab, setTab] = useState("allocation"); // "allocation" | "alerts"
  const [newCatId, setNewCatId] = useState("");
  const [newLimit, setNewLimit] = useState("");
  const [newWarn, setNewWarn] = useState("80");
  const [actionError, setActionError] = useState("");

  const budgetId = budget?.id;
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
  } = useBudgetAlerts(budgetId, Boolean(budgetId) && tab === "alerts");

  const { data: expenseCategories = [] } = useCategories({
    kind: "expense",
    includeInactive: true,
  });

  const addCatMutation = useAddBudgetCategory();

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
    () => expenseCategories.filter((c) => c.is_active && !allocatedIds.has(c.id)),
    [expenseCategories, allocatedIds]
  );

  // Decimal-safe unallocated calculation using BigInt cents
  const unallocatedDecimal = useMemo(() => {
    const totalCents = decimalToCents(progress?.total_limit ?? budget?.total_limit) ?? 0n;
    let allocatedCents = 0n;
    for (const c of progress?.categories ?? []) {
      allocatedCents += decimalToCents(c.limit_amount) ?? 0n;
    }
    const diff = totalCents > allocatedCents ? totalCents - allocatedCents : 0n;
    return centsToDecimalString(diff);
  }, [progress?.total_limit, progress?.categories, budget?.total_limit]);

  if (!budget) return null;

  const pct = progress ? Number(progress.overall_percent_used ?? 0) : 0;
  const exceededCount = (progress?.categories ?? []).filter((c) => c.is_exceeded).length;
  const warningCount = (progress?.categories ?? []).filter(
    (c) => c.is_warning && !c.is_exceeded
  ).length;
  const gaugeStatus =
    exceededCount > 0 || pct >= 100
      ? "danger"
      : warningCount > 0 || pct >= 80
        ? "warning"
        : "brand";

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
        isEn ? "Allocation limit must be greater than 0." : "Hạn mức phân bổ phải lớn hơn 0."
      );
      return;
    }
    if (Number.isNaN(warn) || warn < 1 || warn > 100) {
      setActionError(
        isEn ? "Alert threshold must be between 1% and 100%." : "Ngưỡng cảnh báo phải từ 1% đến 100%."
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

  return (
    <div className="space-y-6">
      {/* Budget Health Hero */}
      <Card tint="default" padding="md">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {loadingProgress ? (
              <div className="size-[112px] shrink-0 rounded-full skeleton-shimmer" />
            ) : (
              <RadialGauge
                value={pct}
                label={isEn ? "used" : "đã dùng"}
                status={gaugeStatus}
                size={112}
              />
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-[-0.015em] text-ink-primary">
                  {budget.name}
                </h2>
                <Badge variant="neutral" size="sm">
                  {isEn
                    ? (PERIOD_TYPE_EN[budget.period_type] ?? budget.period_type)
                    : (PERIOD_TYPE_MAP[budget.period_type] ?? budget.period_type)}
                </Badge>
                {budget.status === "archived" && (
                  <Badge variant="neutral" size="sm">
                    {isEn ? "Archived" : "Đã lưu trữ"}
                  </Badge>
                )}
              </div>

              <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                <Calendar className="size-3.5 text-brand" aria-hidden="true" />
                <span>
                  {formatDate(budget.start_date)} – {formatDate(budget.end_date)}
                </span>
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {exceededCount > 0 && (
                  <Badge variant="danger" icon={<XCircle strokeWidth={2} />}>
                    {isEn ? `${exceededCount} exceeded` : `${exceededCount} vượt hạn mức`}
                  </Badge>
                )}
                {warningCount > 0 && (
                  <Badge variant="warning" icon={<AlertTriangle strokeWidth={2} />}>
                    {isEn ? `${warningCount} near limit` : `${warningCount} sắp chạm ngưỡng`}
                  </Badge>
                )}
                {exceededCount === 0 && warningCount === 0 && (
                  <Badge variant="income" icon={<Check strokeWidth={2.2} />}>
                    {isEn ? "All categories on track" : "Mọi danh mục đang ổn định"}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center lg:gap-6">
            {progress && (
              <div className="grid grid-cols-3 gap-4 rounded-[12px] border border-border-soft bg-surface-2 px-4 py-3 text-xs tabular-nums">
                <div>
                  <p className="text-[11px] text-ink-muted">{isEn ? "Planned" : "Kế hoạch"}</p>
                  <p className="mt-1 text-sm font-bold text-ink-primary">
                    {formatConverted(progress.total_limit)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">{isEn ? "Actual" : "Thực chi"}</p>
                  <p className="mt-1 text-sm font-bold text-expense">
                    {formatConverted(progress.total_spent)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">{isEn ? "Remaining" : "Còn lại"}</p>
                  <p className="mt-1 text-sm font-bold text-income">
                    {formatConverted(progress.total_remaining)}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => onEditBudget(budget)}>
                <Pencil className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{isEn ? "Edit" : "Sửa kỳ"}</span>
              </Button>
              <Button variant="danger-subtle" size="sm" onClick={() => onDeleteBudget(budget)}>
                <Trash2 className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{isEn ? "Delete" : "Xóa"}</span>
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Workspace Tabs: Category Allocation vs Alert History */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          size="sm"
          ariaLabel={isEn ? "Budget workspace tabs" : "Phân mục ngân sách"}
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "allocation",
              label: isEn ? "Category Allocation" : "Phân bổ danh mục",
              count: progress?.categories?.length ?? 0,
            },
            {
              value: "alerts",
              label: isEn ? "Alert History" : "Nhật ký cảnh báo",
            },
          ]}
        />
      </div>

      <FormError message={actionError} />

      {tab === "allocation" && (
        <div className="space-y-4">
          {loadingProgress && (
            <Spinner label={isEn ? "Calculating spending progress…" : "Đang tính tiến độ chi tiêu…"} />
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
                <Card tint="default" padding="sm">
                  <form onSubmit={handleAddCategory} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink-primary">
                        {isEn ? "Add category limit" : "Thêm phân bổ danh mục chi tiêu"}
                      </span>
                      <span className="text-ink-secondary tabular-nums">
                        {isEn ? "Unallocated:" : "Dư địa chưa phân bổ:"}{" "}
                        <strong className="font-semibold text-ink-primary">
                          {formatConverted(unallocatedDecimal)}
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <Select
                          size="sm"
                          label={isEn ? "Category" : "Danh mục"}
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
                        <label
                          htmlFor="budget-new-warn-percent"
                          className="mb-1.5 block text-xs font-medium text-ink-secondary"
                        >
                          {isEn ? "Alert (%)" : "Cảnh báo (%)"}
                        </label>
                        <input
                          id="budget-new-warn-percent"
                          type="number"
                          min="1"
                          max="100"
                          value={newWarn}
                          onChange={(e) => setNewWarn(e.target.value)}
                          className="h-9 w-full rounded-[10px] border border-border bg-surface-2 px-3 text-xs text-ink-primary focus:border-border-focus focus:bg-surface-1 focus:outline-none"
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
                </Card>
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
                <Card tint="default" padding="none">
                  <div className="divide-y divide-border-soft">
                    {progress.categories.map((catItem) => (
                      <BudgetCategoryRow
                        key={catItem.category_id}
                        budgetId={budgetId}
                        item={catItem}
                        originalCurrency={originalCurrency}
                        canConvert={canConvert}
                        formatConverted={formatConverted}
                        isEn={isEn}
                        onError={setActionError}
                      />
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {tab === "alerts" && (
        <Card tint="default" padding="md">
          {loadingAlerts && (
            <Spinner label={isEn ? "Loading alert events…" : "Đang tải nhật ký cảnh báo…"} />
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
            <ol className="relative space-y-3 pl-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-brand-100">
              {alerts.map((al) => {
                const isExceeded = al.level === "exceeded";
                return (
                  <li key={al.id} className="relative">
                    <span
                      className={[
                        "absolute -left-6 top-3.5 flex size-6 items-center justify-center rounded-full ring-4 ring-surface-1",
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

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border-soft bg-surface-2 px-4 py-3">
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
                                : "Sắp chạm ngưỡng"}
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
        </Card>
      )}
    </div>
  );
}
