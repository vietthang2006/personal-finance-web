import { useState } from "react";
import { Button, FormError, Modal } from "@/shared/components";
import { transactionErrorMessage } from "../errorMessages";
import { useDeleteTransaction } from "../hooks";

export default function DeleteTransactionModal({ transaction, onClose }) {
  const deleteMutation = useDeleteTransaction();
  const [error, setError] = useState("");

  if (!transaction) return null;

  function handleConfirm() {
    setError("");
    deleteMutation.mutate(transaction.id, {
      onSuccess: () => onClose(),
      onError: (err) => setError(transactionErrorMessage(err)),
    });
  }

  return (
    <Modal
      title="Xóa giao dịch"
      titleId="delete-tx-title"
      size="sm"
      onClose={onClose}
      disableClose={deleteMutation.isPending}
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        Bạn có chắc muốn xóa giao dịch này? Số dư ví sẽ được hoàn tác tự động và các hóa
        đơn đính kèm (nếu có) sẽ bị gỡ bỏ.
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
          Xóa giao dịch
        </Button>
      </div>
    </Modal>
  );
}
