import { ArrowRight } from "lucide-react";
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
      {isLoading && <Spinner label="Đang tải chi tiết chuyển khoản…" />}

      {isError && (
        <ErrorState
          message={transactionErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && transfer && (
        <div className="space-y-4 text-sm">
          {/* Thẻ tóm tắt lộ trình gradient tím như [A3] Transfer Info */}
          <div
            className="rounded-2xl p-5 text-white shadow-glow"
            style={{
              backgroundImage:
                "linear-gradient(135deg, #7462F0 0%, #5644D2 100%)",
            }}
          >
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="min-w-0">
                <p className="text-xs text-white/80">Ví nguồn</p>
                <p className="mt-0.5 truncate font-semibold">
                  {fromAcc?.name ?? transfer.from_account_id}
                </p>
                <p className="mt-1.5 text-base font-semibold tabular-nums">
                  −{formatMoney(transfer.amount, fromAcc?.currency_code ?? "VND")}
                </p>
              </div>

              <span
                className="flex size-9 items-center justify-center rounded-full bg-white/18 text-white"
                aria-hidden="true"
              >
                <ArrowRight className="size-4" strokeWidth={2} />
              </span>

              <div className="min-w-0 text-right">
                <p className="text-xs text-white/80">Ví đích</p>
                <p className="mt-0.5 truncate font-semibold">
                  {toAcc?.name ?? transfer.to_account_id}
                </p>
                <p className="mt-1.5 text-base font-semibold tabular-nums">
                  +{formatMoney(transfer.to_amount, toAcc?.currency_code ?? "VND")}
                </p>
              </div>
            </div>
          </div>

          <dl className="divide-y divide-border-soft rounded-2xl bg-surface px-4 text-[13px]">
            <div className="flex items-center justify-between py-3">
              <dt className="text-ink-secondary">Ngày chuyển khoản</dt>
              <dd className="font-medium text-ink-primary tabular-nums">
                {formatDate(transfer.transaction_date)}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="text-ink-secondary">Tỷ giá áp dụng</dt>
              <dd className="font-medium text-ink-primary tabular-nums">
                {Number(transfer.exchange_rate)}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="text-ink-secondary">Mục đích</dt>
              <dd className="font-medium text-ink-primary">
                {TRANSFER_PURPOSE_MAP[transfer.purpose] ?? transfer.purpose}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="shrink-0 text-ink-secondary">Ghi chú</dt>
              <dd className="text-right text-ink-primary">
                {transfer.description || "—"}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="text-ink-secondary">Thời điểm ghi nhận</dt>
              <dd className="text-ink-muted tabular-nums">
                {formatDateTime(transfer.created_at)}
              </dd>
            </div>

            {transfer.idempotency_key && (
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="shrink-0 text-ink-secondary">Mã chống trùng</dt>
                <dd className="truncate font-mono text-xs text-ink-muted">
                  {transfer.idempotency_key}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-border-soft pt-4">
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
