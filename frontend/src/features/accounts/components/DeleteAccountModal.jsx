import { useState } from "react";
import { Button, FormError, Modal } from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { accountErrorMessage } from "../errorMessages";
import { useArchiveAccount, useDeleteAccount } from "../hooks";

export default function DeleteAccountModal({ account, onClose }) {
  const deleteMutation = useDeleteAccount();
  const archiveMutation = useArchiveAccount();
  const [error, setError] = useState("");
  const [hasHistoryConflict, setHasHistoryConflict] = useState(false);

  if (!account) return null;

  const isBusy = deleteMutation.isPending || archiveMutation.isPending;

  function handleConfirmDelete() {
    setError("");
    setHasHistoryConflict(false);

    deleteMutation.mutate(account.id, {
      onSuccess: () => onClose(),
      onError: (err) => {
        setError(accountErrorMessage(err));
        if (
          err.status === 409 ||
          err.code === "ACCOUNT_HAS_HISTORY" ||
          err.code === "ACCOUNT_HAS_TRANSACTIONS"
        ) {
          setHasHistoryConflict(true);
        }
      },
    });
  }

  function handleArchiveInstead() {
    setError("");
    archiveMutation.mutate(account.id, {
      onSuccess: () => onClose(),
      onError: (err) => setError(accountErrorMessage(err)),
    });
  }

  return (
    <Modal
      title="Xóa ví / tài khoản"
      titleId="delete-account-title"
      size="sm"
      onClose={onClose}
      disableClose={isBusy}
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        Bạn có chắc muốn xóa vĩnh viễn ví{" "}
        <strong className="font-semibold text-ink-primary">{account.name}</strong> (số dư{" "}
        <strong className="font-semibold text-ink-primary tabular-nums">
          {formatMoney(account.current_balance, account.currency_code)}
        </strong>
        )? Hành động này không thể hoàn tác.
      </p>

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2.5 border-t border-border-soft pt-4">
        <Button variant="secondary" onClick={onClose} disabled={isBusy}>
          Hủy
        </Button>

        {hasHistoryConflict && !account.is_archived && (
          <Button
            variant="primary"
            loading={archiveMutation.isPending}
            onClick={handleArchiveInstead}
          >
            Chuyển sang Lưu trữ
          </Button>
        )}

        <Button
          variant="danger"
          loading={deleteMutation.isPending}
          onClick={handleConfirmDelete}
        >
          Xóa vĩnh viễn
        </Button>
      </div>
    </Modal>
  );
}
