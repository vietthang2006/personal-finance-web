import { useState } from "react";
import { Button, FormError, Modal } from "@/shared/components";
import { budgetErrorMessage } from "../errorMessages";
import { useDeleteBudget } from "../hooks";

export default function DeleteBudgetModal({ budget, onClose }) {
  const deleteMutation = useDeleteBudget();
  const [error, setError] = useState("");

  if (!budget) return null;

  function handleConfirm() {
    setError("");
    deleteMutation.mutate(budget.id, {
      onSuccess: () => onClose(),
      onError: (err) => setError(budgetErrorMessage(err)),
    });
  }

  return (
    <Modal
      title="Xóa kỳ ngân sách"
      titleId="delete-budget-title"
      size="sm"
      onClose={onClose}
      disableClose={deleteMutation.isPending}
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        Bạn có chắc muốn xóa kỳ ngân sách{" "}
        <strong className="font-semibold text-ink-primary">{budget.name}</strong>? Toàn
        bộ phân bổ hạn mức danh mục và lịch sử cảnh báo của kỳ này sẽ bị xóa (các giao
        dịch chi tiêu thực tế vẫn được giữ nguyên).
      </p>

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-5 flex justify-end gap-2.5 border-t border-border-soft pt-4">
        <Button
          variant="secondary"
          onClick={onClose}
          disabled={deleteMutation.isPending}
        >
          Hủy
        </Button>
        <Button
          variant="danger"
          loading={deleteMutation.isPending}
          onClick={handleConfirm}
        >
          Xóa ngân sách
        </Button>
      </div>
    </Modal>
  );
}
