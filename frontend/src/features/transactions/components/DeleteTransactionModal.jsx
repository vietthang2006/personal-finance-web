import { useState } from "react";
import { Button, FormError, Modal } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { transactionErrorMessage } from "../errorMessages";
import { useDeleteTransaction } from "../hooks";

export default function DeleteTransactionModal({ transaction, onClose }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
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
      title={isEn ? "Delete transaction" : "Xóa giao dịch"}
      titleId="delete-tx-title"
      size="sm"
      onClose={onClose}
      disableClose={deleteMutation.isPending}
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        {isEn
          ? "Are you sure you want to delete this transaction? The wallet balance will be automatically reverted and any attached receipts will be removed."
          : "Bạn có chắc muốn xóa giao dịch này? Số dư ví sẽ được hoàn tác tự động và các hóa đơn đính kèm (nếu có) sẽ bị gỡ bỏ."}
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
          {isEn ? "Cancel" : "Hủy"}
        </Button>
        <Button
          variant="danger"
          loading={deleteMutation.isPending}
          onClick={handleConfirm}
        >
          {isEn ? "Delete transaction" : "Xóa giao dịch"}
        </Button>
      </div>
    </Modal>
  );
}
