import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { useCategories } from "@/features/transactions";
import { Button, FormError, Input, Modal, MoneyInput, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { BASE_ENTITY_CURRENCY } from "@/shared/lib/fxConversion";
import { defaultPeriodDates, PERIOD_TYPES } from "../constants";
import { budgetErrorMessage } from "../errorMessages";
import { useCreateBudget, useUpdateBudget } from "../hooks";

function buildInitialForm(budget) {
  if (budget) {
    return {
      name: budget.name ?? "",
      period_type: budget.period_type ?? "monthly",
      start_date: budget.start_date ?? "",
      end_date: budget.end_date ?? "",
      total_limit: String(budget.total_limit ?? ""),
      status: budget.status ?? "active",
    };
  }
  const dates = defaultPeriodDates("monthly");
  return {
    name: "",
    period_type: "monthly",
    start_date: dates.start_date,
    end_date: dates.end_date,
    total_limit: "",
    status: "active",
  };
}

export default function BudgetFormModal({
  budget = null,
  currency = "VND",
  onClose,
}) {
  const isEdit = Boolean(budget);
  const [form, setForm] = useState(() => buildInitialForm(budget));
  const [allocations, setAllocations] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");

  const { data: expenseCategories = [] } = useCategories({ kind: "expense" });
  const createMutation = useCreateBudget();
  const updateMutation = useUpdateBudget();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const allocatedSum = useMemo(
    () =>
      allocations.reduce((acc, item) => acc + (Number(item.limit_amount) || 0), 0),
    [allocations]
  );

  function onChange(e) {
    const { name, value } = e.target;
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");

    if (!isEdit && name === "period_type") {
      if (value !== "custom") {
        const dates = defaultPeriodDates(value);
        setForm((prev) => ({
          ...prev,
          period_type: value,
          start_date: dates.start_date,
          end_date: dates.end_date,
        }));
        return;
      }
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function addAllocationRow() {
    const usedIds = new Set(allocations.map((a) => String(a.category_id)));
    const nextCat = expenseCategories.find((c) => !usedIds.has(String(c.id)));
    if (!nextCat) return;
    setAllocations((prev) => [
      ...prev,
      {
        category_id: String(nextCat.id),
        limit_amount: "",
        warn_percent: "80",
      },
    ]);
  }

  function updateAllocationRow(index, patch) {
    setServerError("");
    setAllocations((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  function removeAllocationRow(index) {
    setAllocations((prev) => prev.filter((_, idx) => idx !== index));
  }

  function validate() {
    const errs = {};
    if (!form.name.trim()) {
      errs.name = isEn
        ? "Please enter a budget period name"
        : "Vui lòng nhập tên kỳ ngân sách";
    }
    const total = Number(form.total_limit);
    if (!form.total_limit || Number.isNaN(total) || total <= 0) {
      errs.total_limit = isEn
        ? "Total limit must be greater than 0"
        : "Tổng hạn mức phải lớn hơn 0";
    }
    if (!form.start_date) {
      errs.start_date = isEn ? "Select a start date" : "Chọn ngày bắt đầu";
    }
    if (!form.end_date) {
      errs.end_date = isEn ? "Select an end date" : "Chọn ngày kết thúc";
    }
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      errs.end_date = isEn
        ? "End date must be on or after start date"
        : "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu";
    }

    if (!isEdit && allocations.length > 0) {
      const seen = new Set();
      for (const a of allocations) {
        if (!a.category_id) {
          setServerError(
            isEn
              ? "Please select a category for every allocation row."
              : "Vui lòng chọn danh mục cho mọi dòng phân bổ."
          );
          return false;
        }
        if (seen.has(String(a.category_id))) {
          setServerError(
            isEn
              ? "Cannot select the same category more than once."
              : "Không được chọn trùng một danh mục nhiều lần."
          );
          return false;
        }
        seen.add(String(a.category_id));

        const lim = Number(a.limit_amount);
        const warn = Number(a.warn_percent);
        if (!a.limit_amount || Number.isNaN(lim) || lim <= 0) {
          setServerError(
            isEn
              ? "Each category allocation limit must be greater than 0."
              : "Hạn mức phân bổ của từng danh mục phải lớn hơn 0."
          );
          return false;
        }
        if (Number.isNaN(warn) || warn < 1 || warn > 100) {
          setServerError(
            isEn
              ? "Alert threshold (%) must be between 1 and 100."
              : "Ngưỡng cảnh báo (%) phải nằm trong khoảng 1–100."
          );
          return false;
        }
      }
      if (!Number.isNaN(total) && allocatedSum > total) {
        errs.total_limit = isEn
          ? "Total category allocations exceed the total budget limit"
          : "Tổng hạn mức phân bổ danh mục đang vượt quá tổng ngân sách";
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    const handleError = (err) => {
      if (err.details && typeof err.details === "object") {
        setFieldErrors((prev) => ({ ...prev, ...err.details }));
      }
      setServerError(budgetErrorMessage(err));
    };

    if (!isEdit) {
      const payload = {
        name: form.name.trim(),
        period_type: form.period_type,
        start_date: form.start_date,
        end_date: form.end_date,
        total_limit: String(form.total_limit).trim(),
        categories: allocations.map((a) => ({
          category_id: Number(a.category_id),
          limit_amount: String(a.limit_amount).trim(),
          warn_percent: Number(a.warn_percent) || 80,
        })),
      };
      createMutation.mutate(payload, {
        onSuccess: () => onClose(),
        onError: handleError,
      });
      return;
    }

    const updatePayload = {
      name: form.name.trim(),
      period_type: form.period_type,
      start_date: form.start_date,
      end_date: form.end_date,
      total_limit: String(form.total_limit).trim(),
      status: form.status,
    };

    updateMutation.mutate(
      { budgetId: budget.id, data: updatePayload },
      { onSuccess: () => onClose(), onError: handleError }
    );
  }

  const { lang } = useI18n();
  const isEn = lang === "en";

  return (
    <Modal
      title={
        isEdit
          ? isEn
            ? "Edit budget period"
            : "Chỉnh sửa kỳ ngân sách"
          : isEn
            ? "Create new budget period"
            : "Tạo kỳ ngân sách mới"
      }
      titleId="budget-form-title"
      size="lg"
      onClose={onClose}
      disableClose={isSubmitting}
    >
      <FormError message={serverError} />

      <form onSubmit={handleSubmit} noValidate>
        <Input
          label={isEn ? "Budget period name *" : "Tên kỳ ngân sách *"}
          name="name"
          placeholder={
            isEn
              ? "e.g. November Living Budget…"
              : "Ví dụ: Ngân sách sinh hoạt Tháng 11…"
          }
          value={form.name}
          onChange={onChange}
          error={fieldErrors.name}
        />

        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            id="b-period"
            name="period_type"
            label={isEn ? "Budget period *" : "Chu kỳ ngân sách *"}
            value={form.period_type}
            onChange={onChange}
          >
            {PERIOD_TYPES.map((p) => (
              <option key={p.value} value={p.value}>
                {isEn
                  ? p.value === "monthly"
                    ? "Monthly"
                    : p.value === "weekly"
                      ? "Weekly"
                      : p.value === "quarterly"
                        ? "Quarterly"
                        : p.value === "yearly"
                          ? "Yearly"
                          : "Custom"
                  : p.label}
              </option>
            ))}
          </Select>

          <MoneyInput
            label={
              isEn
                ? `Total spending limit (${BASE_ENTITY_CURRENCY}) *`
                : `Tổng hạn mức chi tiêu (${BASE_ENTITY_CURRENCY}) *`
            }
            name="total_limit"
            currency={BASE_ENTITY_CURRENCY}
            containerClassName="mb-0"
            placeholder={isEn ? "e.g. 15000000" : "Ví dụ: 15000000"}
            value={form.total_limit}
            onChange={onChange}
            error={fieldErrors.total_limit}
          />
        </div>

        {Number(form.total_limit) >= 1_000_000_000 && (
          <p
            role="status"
            className="mb-4 rounded-[10px] border border-warning-border border-l-4 border-l-warning bg-warning-bg px-3.5 py-2.5 text-xs font-medium text-warning"
          >
            {isEn
              ? `Unusually high budget limit (${formatMoney(form.total_limit, BASE_ENTITY_CURRENCY)}). Please double-check trailing zeros before saving.`
              : `Hạn mức ngân sách lớn bất thường (${formatMoney(form.total_limit, BASE_ENTITY_CURRENCY)}). Vui lòng kiểm tra kỹ số chữ số 0 trước khi lưu.`}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={isEn ? "Start date *" : "Từ ngày *"}
            name="start_date"
            type="date"
            value={form.start_date}
            onChange={onChange}
            error={fieldErrors.start_date}
          />
          <Input
            label={isEn ? "End date *" : "Đến ngày *"}
            name="end_date"
            type="date"
            value={form.end_date}
            onChange={onChange}
            error={fieldErrors.end_date}
          />
        </div>

        {isEdit && (
          <Select
            id="b-status"
            name="status"
            label={isEn ? "Budget period status" : "Trạng thái kỳ ngân sách"}
            containerClassName="mb-4"
            value={form.status}
            onChange={onChange}
          >
            <option value="active">{isEn ? "Active" : "Đang áp dụng"}</option>
            <option value="archived">{isEn ? "Archived" : "Đã lưu trữ"}</option>
          </Select>
        )}

        {!isEdit && (
          <div className="mt-2 rounded-[10px] border border-border-soft bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-ink-primary">
                  {isEn
                    ? "Category limit allocations (optional)"
                    : "Phân bổ hạn mức danh mục (tùy chọn)"}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  {isEn ? "Allocated:" : "Đã phân bổ:"}{" "}
                  {formatMoney(allocatedSum, currency)} /{" "}
                  {formatMoney(Number(form.total_limit) || 0, currency)}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={allocations.length >= expenseCategories.length}
                onClick={addAllocationRow}
              >
                <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{isEn ? "Add category" : "Thêm danh mục"}</span>
              </Button>
            </div>

            {allocations.length > 0 && (
              <div className="mt-3 space-y-2.5">
                {allocations.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 items-center gap-2 rounded-[10px] border border-border-soft bg-shell p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <select
                        value={row.category_id}
                        onChange={(e) =>
                          updateAllocationRow(idx, { category_id: e.target.value })
                        }
                        aria-label={isEn ? "Expense category" : "Danh mục chi tiêu"}
                        className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs text-ink-primary focus:bg-shell focus:border-border-focus focus:outline-none"
                      >
                        {expenseCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <MoneyInput
                        compact
                        currency={BASE_ENTITY_CURRENCY}
                        containerClassName="mb-0"
                        placeholder={isEn ? "Limit…" : "Hạn mức…"}
                        value={row.limit_amount}
                        onChange={(e) =>
                          updateAllocationRow(idx, { limit_amount: e.target.value })
                        }
                        aria-label={isEn ? "Category limit" : "Hạn mức danh mục"}
                      />
                    </div>

                    <div className="flex items-center gap-1 sm:col-span-2">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={row.warn_percent}
                        onChange={(e) =>
                          updateAllocationRow(idx, { warn_percent: e.target.value })
                        }
                        aria-label={
                          isEn ? "Alert threshold percent" : "Ngưỡng cảnh báo phần trăm"
                        }
                        className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs text-ink-primary focus:bg-shell focus:border-border-focus focus:outline-none"
                      />
                      <span className="text-xs text-ink-muted">%</span>
                    </div>

                    <div className="text-right sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => removeAllocationRow(idx)}
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger focus-visible:outline-2 focus-visible:outline-brand-600"
                        aria-label={
                          isEn ? "Remove allocation row" : "Xóa dòng phân bổ"
                        }
                      >
                        <X className="size-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5 border-t border-border-soft pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEdit
              ? isEn
                ? "Save changes"
                : "Lưu thay đổi"
              : isEn
                ? "Create budget"
                : "Tạo ngân sách"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
