import { useState } from "react";
import { Button, FormError, Input, Modal } from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { tomorrowISODate } from "../constants";
import { goalErrorMessage } from "../errorMessages";
import { useCreateGoal, useUpdateGoal } from "../hooks";

function buildInitialForm(goal) {
  if (goal) {
    return {
      name: goal.name ?? "",
      target_amount: String(goal.target_amount ?? ""),
      deadline: goal.deadline ?? "",
      description: goal.description ?? "",
    };
  }
  return {
    name: "",
    target_amount: "",
    deadline: "",
    description: "",
  };
}

export default function GoalFormModal({
  goal = null,
  currency = "VND",
  onClose,
}) {
  const isEdit = Boolean(goal);
  const [form, setForm] = useState(() => buildInitialForm(goal));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");

  const createMutation = useCreateGoal();
  const updateMutation = useUpdateGoal();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const minDeadline = tomorrowISODate();
  const currentSaved = isEdit ? Number(goal.current_amount ?? 0) : 0;

  function onChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");
  }

  function validate() {
    const errs = {};
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      errs.name = "Vui lòng nhập tên mục tiêu";
    } else if (trimmedName.length > 100) {
      errs.name = "Tên mục tiêu tối đa 100 ký tự";
    }

    const target = Number(form.target_amount);
    if (!form.target_amount || Number.isNaN(target) || target <= 0) {
      errs.target_amount = "Số tiền mục tiêu phải lớn hơn 0";
    } else if (isEdit && target < currentSaved) {
      errs.target_amount = `Không được nhỏ hơn số tiền đã tích lũy (${formatMoney(currentSaved, currency)})`;
    }

    if (form.deadline && form.deadline < minDeadline) {
      errs.deadline = "Hạn chót phải từ ngày mai trở đi";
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
      setServerError(goalErrorMessage(err));
    };

    if (!isEdit) {
      const payload = {
        name: form.name.trim(),
        target_amount: String(form.target_amount).trim(),
        deadline: form.deadline || null,
        description: form.description.trim() || null,
      };
      createMutation.mutate(payload, {
        onSuccess: () => onClose(),
        onError: handleError,
      });
      return;
    }

    const updatePayload = {};
    if (form.name.trim() !== goal.name) {
      updatePayload.name = form.name.trim();
    }
    if (Number(form.target_amount) !== Number(goal.target_amount)) {
      updatePayload.target_amount = String(form.target_amount).trim();
    }
    if ((form.deadline || null) !== (goal.deadline ?? null)) {
      if (form.deadline) {
        updatePayload.deadline = form.deadline;
      }
    }
    const nextDesc = form.description.trim() || null;
    if (nextDesc !== (goal.description ?? null)) {
      updatePayload.description = nextDesc;
    }

    if (Object.keys(updatePayload).length === 0) {
      onClose();
      return;
    }

    updateMutation.mutate(
      { goalId: goal.id, data: updatePayload },
      { onSuccess: () => onClose(), onError: handleError }
    );
  }

  return (
    <Modal
      title={isEdit ? "Chỉnh sửa mục tiêu tiết kiệm" : "Tạo mục tiêu tiết kiệm mới"}
      titleId="goal-form-title"
      size="md"
      onClose={onClose}
      disableClose={isSubmitting}
    >
      <FormError message={serverError} />

      <form onSubmit={handleSubmit} noValidate>
        <Input
          label="Tên mục tiêu *"
          name="name"
          placeholder="Ví dụ: Quỹ khẩn cấp 6 tháng, Du lịch Nhật Bản…"
          value={form.name}
          onChange={onChange}
          error={fieldErrors.name}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={`Số tiền mục tiêu (${currency}) *`}
            name="target_amount"
            type="number"
            min={isEdit && currentSaved > 0 ? String(currentSaved) : "1"}
            step="any"
            placeholder="Ví dụ: 50000000"
            value={form.target_amount}
            onChange={onChange}
            error={fieldErrors.target_amount}
          />
          <Input
            label="Hạn chót dự kiến (tùy chọn)"
            name="deadline"
            type="date"
            min={minDeadline}
            value={form.deadline}
            onChange={onChange}
            error={fieldErrors.deadline}
          />
        </div>

        <div className="mb-4 flex flex-col gap-1.5">
          <label
            htmlFor="goal-desc"
            className="text-[13px] font-medium text-ink-primary"
          >
            Mô tả kế hoạch (tùy chọn)
          </label>
          <textarea
            id="goal-desc"
            name="description"
            rows={2}
            maxLength={500}
            value={form.description}
            onChange={onChange}
            placeholder="Ghi chú mục đích hoặc kế hoạch tích lũy…"
            className="rounded-[14px] border border-border-strong/70 bg-surface px-3.5 py-2.5 text-sm text-ink-primary transition-[background-color,border-color,box-shadow] duration-200 placeholder:text-ink-muted hover:border-brand-200 focus:bg-shell focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15"
          />
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-border-soft pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? "Lưu thay đổi" : "Tạo mục tiêu"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
