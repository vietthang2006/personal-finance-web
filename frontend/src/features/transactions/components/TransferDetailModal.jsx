import { Button, ErrorState, Modal, Spinner } from "@/shared/components";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { TRANSFER_PURPOSE_MAP } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import { useTransfer } from "../hooks";

export default function TransferDetailModal({
  transferId,
  accountMap = {},
  onClose,
}) {
  const {
    data: transfer,
    isLoading,
    isError,
    error,
    refetch,
  } = useTransfer(transferId, Boolean(transferId));

  if (!transferId) return null;

  const fromAcc = transfer ? accountMap[transfer.from_account_id] : null;
  const toAcc = transfer ? accountMap[transfer.to_account_id] : null;

  return (
    <Modal
      title="Chi tiết lệnh chuyển khoản"
      titleId="transfer-detail-title"
      size="md"
      onClose={onClose}
    >
      {isLoading && <Spinner label="Đang tải chi tiết chuyển khoản..." />}

      {isError && (
        <ErrorState
          message={transactionErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && transfer && (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-subtle p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-ink-secondary">Ví nguồn (Trích tiền)</p>
              <p className="mt-0.5 font-semibold text-ink-primary">
                {fromAcc?.name ?? transfer.from_account_id}
              </p>
              <p className="mt-1 text-base font-semibold text-expense tabular-nums">
                -{formatMoney(transfer.amount, fromAcc?.currency_code ?? "VND")}
              </p>
            </div>

            <div>
              <p className="text-xs text-ink-secondary">Ví đích (Nhận tiền)</p>
              <p className="mt-0.5 font-semibold text-ink-primary">
                {toAcc?.name ?? transfer.to_account_id}
              </p>
              <p className="mt-1 text-base font-semibold text-income tabular-nums">
                +{formatMoney(transfer.to_amount, toAcc?.currency_code ?? "VND")}
              </p>
            </div>
          </div>

          <dl className="divide-y divide-border rounded-xl border border-border bg-surface px-4 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-ink-secondary">Ngày chuyển khoản</dt>
              <dd className="font-medium text-ink-primary tabular-nums">
                {formatDate(transfer.transaction_date)}
              </dd>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <dt className="text-ink-secondary">Tỷ giá áp dụng</dt>
              <dd className="font-medium text-ink-primary tabular-nums">
                {Number(transfer.exchange_rate)}
              </dd>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <dt className="text-ink-secondary">Mục đích</dt>
              <dd className="font-medium text-ink-primary">
                {TRANSFER_PURPOSE_MAP[transfer.purpose] ?? transfer.purpose}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-ink-secondary">Ghi chú</dt>
              <dd className="text-right text-ink-primary">
                {transfer.description || "—"}
              </dd>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <dt className="text-ink-secondary">Thời điểm ghi nhận</dt>
              <dd className="text-ink-muted tabular-nums">
                {formatDateTime(transfer.created_at)}
              </dd>
            </div>

            {transfer.idempotency_key && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-ink-secondary">Mã chống trùng</dt>
                <dd className="truncate font-mono text-[11px] text-ink-muted">
                  {transfer.idempotency_key}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
