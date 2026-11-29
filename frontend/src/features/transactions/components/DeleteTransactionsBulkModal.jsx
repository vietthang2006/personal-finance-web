import { useState } from "react";
import { Button, FormError, Modal } from "@/shared/components";
import { transactionErrorMessage } from "../errorMessages";
import { useBulkDeleteTransactions } from "../hooks";

export default function DeleteTransactionsBulkModal({
  transactions = [],
  onClose,
  onDeleted,
}) {
  const bulkDeleteMutation = useBulkDeleteTransactions();
  const [error, setError] = useState("");

  if (!transactions.length) return null;

  const count = transactions.length;

  function handleConfirm() {
    setError("");
    const ids = transactions.map((t) => t.id);
    bulkDeleteMutation.mutate(ids, {
      onSuccess: ({ deletedIds, failed }) => {
        if (failed.length === 0) {
          onDeleted?.(deletedIds);
          onClose();
          return;
        }
        onDeleted?.(deletedIds);
        const firstMsg = transactionErrorMessage(failed[0].error);
        setError(
          `Đã xóa ${deletedIds.length}/${count} giao dịch. ${failed.length} giao dịch lỗi: ${firstMsg}`
        );
      },
      onError: (err) => setError(transactionErrorMessage(err)),
    });
  }

  return (
    <Modal
      title={`Xóa ${count} giao dịch đã chọn`}
      titleId="bulk-delete-tx-title"
      size="sm"
      onClose={onClose}
      disableClose={bulkDeleteMutation.isPending}
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        Bạn có chắc muốn xóa{" "}
        <strong className="font-semibold text-ink-primary">{count} giao dịch</strong>{" "}
        đã chọn? Số dư của các ví liên quan sẽ được hoàn tác tự động và hóa đơn đính kèm
        (nếu có) sẽ bị gỡ bỏ.
      </p>

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-5 flex justify-end gap-2.5 border-t border-border-soft pt-4">
        <Button
          variant="secondary"
          onClick={onClose}
          disabled={bulkDeleteMutation.isPending}
        >
          Hủy
        </Button>
        <Button
          variant="danger"
          loading={bulkDeleteMutation.isPending}
          onClick={handleConfirm}
        >
          Xóa {count} giao dịch
        </Button>
      </div>
    </Modal>
  );
}
