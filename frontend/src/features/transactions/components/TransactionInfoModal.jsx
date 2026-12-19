import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  FileImage,
  FileText,
  Paperclip,
  Pencil,
} from "lucide-react";
import { Avatar, Badge, Button, FormError, Modal, Spinner } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { downloadAttachment } from "../api";
import { useAttachments, useTransactionTags } from "../hooks";

function getSourceLabel(source, isEn) {
  const map = {
    manual: isEn ? "Manual entry" : "Nhập thủ công",
    import: isEn ? "Statement import" : "Nhập từ sao kê",
    goal: isEn ? "Savings goal" : "Mục tiêu tiết kiệm",
    loan: isEn ? "Loan" : "Vay & Cho vay",
    loan_principal: isEn ? "Loan principal" : "Gốc vay / cho vay",
    loan_interest: isEn ? "Loan interest" : "Lãi vay / cho vay",
    investment_capital: isEn ? "Investment capital" : "Vốn đầu tư",
    investment_yield: isEn ? "Investment return" : "Lợi nhuận đầu tư",
  };
  return map[source] ?? (isEn ? "Manual entry" : "Nhập thủ công");
}

export default function TransactionInfoModal({
  transaction,
  account,
  category,
  onClose,
  onEdit,
  onOpenAttachments,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [downloadError, setDownloadError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);

  const txId = transaction?.id;
  const { data: txTags = [], isLoading: loadingTags } = useTransactionTags(
    txId,
    Boolean(txId)
  );
  const {
    data: attachments = [],
    isLoading: loadingAttachments,
  } = useAttachments(txId, Boolean(txId));

  if (!transaction) return null;

  const isExpense = transaction.kind === "expense";
  const TypeIcon = isExpense ? ArrowUpRight : ArrowDownLeft;
  const currency = account?.currency_code ?? "VND";
  const categoryLabel =
    category?.name ??
    (isExpense
      ? isEn
        ? "Expense"
        : "Chi tiêu"
      : isEn
        ? "Income"
        : "Thu nhập");
  const merchantText = transaction.merchant?.trim() || "";
  const descriptionText = transaction.description?.trim() || "";

  async function handleDownload(att) {
    setDownloadError("");
    setDownloadingId(att.id);
    try {
      await downloadAttachment(txId, att.id, att.file_name);
    } catch (err) {
      setDownloadError(
        err?.message ||
          (isEn
            ? "Could not download receipt attachment."
            : "Không thể tải hóa đơn đính kèm.")
      );
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <Modal
      title={isEn ? "Transaction Details" : "Chi tiết giao dịch"}
      subtitle={`${categoryLabel} · ${formatDate(transaction.transaction_date)}`}
      titleId="tx-info-title"
      size="lg"
      onClose={onClose}
    >
      <FormError message={downloadError} />

      {/* Tóm tắt số tiền & loại giao dịch */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-border-soft bg-surface p-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <Avatar
            icon={<TypeIcon strokeWidth={1.85} />}
            tone={isExpense ? "expense" : "income"}
            size="lg"
          />
          <div className="min-w-0">
            <p className="text-base font-semibold text-ink-primary">
              {categoryLabel}
            </p>
            {merchantText ? (
              <p className="mt-0.5 text-[13px] text-ink-secondary">
                {merchantText}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-ink-muted">
                {isExpense
                  ? isEn
                    ? "Expense transaction"
                    : "Giao dịch chi tiêu"
                  : isEn
                    ? "Income transaction"
                    : "Giao dịch thu nhập"}
              </p>
            )}
          </div>
        </div>

        <div className="text-right">
          <p
            className={[
              "text-xl font-semibold tabular-nums",
              isExpense ? "text-expense" : "text-income",
            ].join(" ")}
          >
            {isExpense ? "−" : "+"}
            {formatMoney(transaction.amount, currency)}
          </p>
          <Badge variant={isExpense ? "expense" : "income"} className="mt-1">
            {isExpense
              ? isEn
                ? "Expense"
                : "Chi tiêu"
              : isEn
                ? "Income"
                : "Thu nhập"}
          </Badge>
        </div>
      </div>

      {/* Bảng thông tin chi tiết */}
      <dl className="mb-5 grid grid-cols-1 gap-3 rounded-[10px] border border-border-soft bg-shell p-5 text-[13px] sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink-muted">
            {isEn ? "Category" : "Danh mục"}
          </dt>
          <dd className="mt-0.5 font-medium text-ink-primary">{categoryLabel}</dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">
            {isEn ? "Wallet / Account" : "Ví / Tài khoản"}
          </dt>
          <dd className="mt-0.5 font-medium text-ink-primary">
            {account?.name ?? transaction.account_id}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">
            {isEn ? "Transaction date" : "Ngày giao dịch"}
          </dt>
          <dd className="mt-0.5 font-medium text-ink-primary tabular-nums">
            {formatDate(transaction.transaction_date)}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">
            {isEn ? "Merchant / Store" : "Đối tác / Cửa hàng"}
          </dt>
          <dd className="mt-0.5 font-medium text-ink-primary">
            {merchantText || (
              <span className="text-ink-muted">{isEn ? "None" : "Không có"}</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">
            {isEn ? "Source" : "Nguồn ghi nhận"}
          </dt>
          <dd className="mt-0.5 font-medium text-ink-primary">
            {getSourceLabel(transaction.source, isEn)}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-ink-muted">{isEn ? "Tags" : "Nhãn"}</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {loadingTags ? (
              <span className="text-xs text-ink-muted">
                {isEn ? "Loading…" : "Đang tải…"}
              </span>
            ) : txTags.length === 0 ? (
              <span className="text-ink-muted">
                {isEn ? "No tags" : "Chưa gắn nhãn"}
              </span>
            ) : (
              txTags.map((tag) => (
                <Badge key={tag.id} variant="neutral">
                  {tag.name}
                </Badge>
              ))
            )}
          </dd>
        </div>

        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-muted">
            {isEn ? "Notes / Description" : "Ghi chú / Nội dung chi tiết"}
          </dt>
          <dd className="mt-1 whitespace-pre-wrap break-words rounded-[10px] border border-border-soft bg-surface px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-primary">
            {descriptionText || (
              <span className="text-ink-muted">
                {isEn ? "No notes" : "Không có ghi chú"}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {/* Hóa đơn tải lên */}
      <div className="rounded-[10px] border border-border-soft bg-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink-primary">
            {isEn
              ? `Attached receipts (${attachments.length})`
              : `Hóa đơn đính kèm (${attachments.length})`}
          </h3>
          {onOpenAttachments && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onOpenAttachments(transaction);
              }}
            >
              <Paperclip className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{isEn ? "Manage receipts" : "Quản lý hóa đơn"}</span>
            </Button>
          )}
        </div>

        {loadingAttachments ? (
          <Spinner label={isEn ? "Loading receipts…" : "Đang tải hóa đơn…"} />
        ) : attachments.length === 0 ? (
          <p className="text-[13px] text-ink-muted">
            {isEn
              ? "No receipts uploaded for this transaction yet."
              : "Chưa có hóa đơn nào được tải lên cho giao dịch này."}
          </p>
        ) : (
          <ul className="space-y-2">
            {attachments.map((att) => {
              const isPdf = att.mime_type === "application/pdf";
              const FileIcon = isPdf ? FileText : FileImage;
              const sizeKb = Math.max(
                1,
                Math.round((att.size_bytes ?? 0) / 1024)
              );

              return (
                <li
                  key={att.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border-soft bg-shell px-4 py-3 shadow-2xs"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-brand-border bg-brand-100 text-brand-700"
                      aria-hidden="true"
                    >
                      <FileIcon className="size-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-ink-primary">
                        {att.file_name}
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {sizeKb} KB · {formatDateTime(att.uploaded_at)}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    loading={downloadingId === att.id}
                    onClick={() => handleDownload(att)}
                  >
                    <Download className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{isEn ? "Download" : "Tải về"}</span>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Chân modal */}
      <div className="mt-5 flex justify-end gap-2">
        {onEdit && (
          <Button
            variant="secondary"
            onClick={() => {
              onClose();
              onEdit(transaction);
            }}
          >
            <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{isEn ? "Edit" : "Chỉnh sửa"}</span>
          </Button>
        )}
        <Button onClick={onClose}>{isEn ? "Close" : "Đóng"}</Button>
      </div>
    </Modal>
  );
}
