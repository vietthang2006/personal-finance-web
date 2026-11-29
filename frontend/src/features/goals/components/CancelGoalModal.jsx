import { useState } from "react";
import { Button, FormError, Modal } from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { goalErrorMessage } from "../errorMessages";
import { useCancelGoal } from "../hooks";

export default function CancelGoalModal({ goal, currency = "VND", onClose }) {
  const cancelMutation = useCancelGoal();
  const [error, setError] = useState("");

  if (!goal) return null;

  function handleConfirm() {
    setError("");
    cancelMutation.mutate(goal.id, {
      onSuccess: () => onClose(),
      onError: (err) => setError(goalErrorMessage(err)),
    });
  }

  return (
    <Modal
      title="Hủy mục tiêu tiết kiệm"
      titleId="cancel-goal-title"
      size="sm"
      onClose={onClose}
      disableClose={cancelMutation.isPending}
    >
      <div className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
        <p>
          Bạn có chắc muốn hủy mục tiêu{" "}
          <strong className="font-semibold text-ink-primary">{goal.name}</strong> (đã
          tích lũy{" "}
          <strong className="font-semibold text-ink-primary tabular-nums">
            {formatMoney(goal.current_amount, currency)}
          </strong>
          )?
        </p>
        <p className="rounded-lg border border-border bg-surface-subtle p-2.5 text-xs">
          Lưu ý: Sau khi hủy, mục tiêu sẽ dừng nhận đóng góp mới. Lịch sử đóng góp và
          các bút toán trích quỹ trước đó trong sổ giao dịch vẫn được giữ nguyên để
          đối soát.
        </p>
      </div>

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
        <Button
          variant="secondary"
          onClick={onClose}
          disabled={cancelMutation.isPending}
        >
          Quay lại
        </Button>
        <Button
          variant="danger"
          loading={cancelMutation.isPending}
          onClick={handleConfirm}
        >
          Xác nhận hủy mục tiêu
        </Button>
      </div>
    </Modal>
  );
}
