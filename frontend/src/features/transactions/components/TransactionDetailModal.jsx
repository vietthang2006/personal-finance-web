import { useState } from "react";
import { Button, EmptyState, FormError, Modal, Select, Spinner } from "@/shared/components";
import { formatDateTime } from "@/shared/lib/formatDate";
import { downloadAttachment } from "../api";
import {
  ALLOWED_ATTACHMENT_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_ATTACHMENTS_PER_TX,
} from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import {
  useAssignTransactionTags,
  useAttachments,
  useDeleteAttachment,
  useRemoveTransactionTag,
  useTags,
  useTransactionTags,
  useUploadAttachment,
} from "../hooks";

export default function TransactionDetailModal({ transaction, onClose }) {
  const [error, setError] = useState("");
  const [selectedTagId, setSelectedTagId] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);

  const txId = transaction?.id;

  const { data: allTags = [] } = useTags();
  const {
    data: txTags = [],
    isLoading: loadingTags,
  } = useTransactionTags(txId, Boolean(txId));
  const {
    data: attachments = [],
    isLoading: loadingAttachments,
  } = useAttachments(txId, Boolean(txId));

  const assignTagsMutation = useAssignTransactionTags();
  const removeTagMutation = useRemoveTransactionTag();
  const uploadMutation = useUploadAttachment();
  const deleteAttachmentMutation = useDeleteAttachment();

  if (!transaction) return null;

  const availableTags = allTags.filter(
    (t) => !txTags.some((assigned) => assigned.id === t.id)
  );

  function handleAddTag() {
    if (!selectedTagId) return;
    setError("");
    assignTagsMutation.mutate(
      { transactionId: txId, tagIds: [Number(selectedTagId)] },
      {
        onSuccess: () => setSelectedTagId(""),
        onError: (err) => setError(transactionErrorMessage(err)),
      }
    );
  }

  function handleRemoveTag(tagId) {
    setError("");
    removeTagMutation.mutate(
      { transactionId: txId, tagId },
      { onError: (err) => setError(transactionErrorMessage(err)) }
    );
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    if (attachments.length >= MAX_ATTACHMENTS_PER_TX) {
      setError(`Mỗi giao dịch chỉ đính kèm tối đa ${MAX_ATTACHMENTS_PER_TX} tệp.`);
      return;
    }
    if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      setError("Chỉ hỗ trợ tệp JPG, PNG hoặc PDF.");
      return;
    }
    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      setError("Dung lượng tệp tối đa là 10MB.");
      return;
    }

    uploadMutation.mutate(
      { transactionId: txId, file },
      { onError: (err) => setError(transactionErrorMessage(err)) }
    );
  }

  async function handleDownload(att) {
    setError("");
    setDownloadingId(att.id);
    try {
      await downloadAttachment(txId, att.id, att.file_name);
    } catch (err) {
      setError(err.message || "Không thể tải tệp đính kèm.");
    } finally {
      setDownloadingId(null);
    }
  }

  function handleDeleteAttachment(attachmentId) {
    setError("");
    deleteAttachmentMutation.mutate(
      { transactionId: txId, attachmentId },
      { onError: (err) => setError(transactionErrorMessage(err)) }
    );
  }

  const uploadDisabled =
    uploadMutation.isPending || attachments.length >= MAX_ATTACHMENTS_PER_TX;

  return (
    <Modal
      title="Nhãn & Hóa đơn đính kèm"
      subtitle={transaction.merchant || transaction.description || "Giao dịch"}
      titleId="tx-detail-title"
      size="lg"
      onClose={onClose}
    >
      <FormError message={error} />

      {/* Phần Nhãn (Tags) */}
      <div className="mb-5 rounded-xl border border-border bg-surface-subtle/50 p-4">
        <h3 className="mb-3 text-xs font-semibold tracking-wide uppercase text-ink-secondary">
          Nhãn đã gắn ({txTags.length}/10)
        </h3>

        {loadingTags ? (
          <Spinner label="Đang tải nhãn..." />
        ) : (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {txTags.length === 0 ? (
              <p className="text-xs text-ink-muted">Chưa gắn nhãn nào.</p>
            ) : (
              txTags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary"
                >
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag.id)}
                    className="ml-0.5 cursor-pointer rounded text-ink-muted hover:text-danger focus-visible:outline-2 focus-visible:outline-brand"
                    aria-label={`Gỡ nhãn ${tag.name}`}
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
        )}

        {availableTags.length > 0 && txTags.length < 10 && (
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <Select
                size="sm"
                aria-label="Chọn nhãn để gắn"
                value={selectedTagId}
                onChange={(e) => setSelectedTagId(e.target.value)}
              >
                <option value="">-- Chọn nhãn để gắn --</option>
                {availableTags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={!selectedTagId}
              loading={assignTagsMutation.isPending}
              onClick={handleAddTag}
            >
              Gắn nhãn
            </Button>
          </div>
        )}
      </div>

      {/* Phần Đính kèm hóa đơn (Attachments) */}
      <div className="rounded-xl border border-border bg-surface-subtle/50 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wide uppercase text-ink-secondary">
              Hóa đơn / Chứng từ ({attachments.length}/{MAX_ATTACHMENTS_PER_TX})
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Hỗ trợ JPG, PNG, PDF — tối đa 10MB/tệp
            </p>
          </div>

          <label
            className={[
              "inline-flex h-8 items-center justify-center rounded-lg border px-3 text-xs font-medium transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand",
              uploadDisabled
                ? "cursor-not-allowed border-brand bg-brand text-white opacity-55"
                : "cursor-pointer border-brand bg-brand text-white hover:border-brand-hover hover:bg-brand-hover",
            ].join(" ")}
          >
            {uploadMutation.isPending ? "Đang tải lên..." : "+ Tải hóa đơn lên"}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={handleFileChange}
              disabled={uploadDisabled}
              className="sr-only"
            />
          </label>
        </div>

        {loadingAttachments && <Spinner label="Đang tải danh sách hóa đơn..." />}

        {!loadingAttachments && attachments.length === 0 && (
          <EmptyState text="Chưa có hóa đơn đính kèm nào." />
        )}

        {!loadingAttachments && attachments.length > 0 && (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {attachments.map((att) => (
              <li
                key={att.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm transition-colors hover:bg-surface-hover/50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink-primary">
                    {att.file_name}
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {(att.size_bytes / 1024).toFixed(1)} KB •{" "}
                    {formatDateTime(att.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={downloadingId === att.id}
                    onClick={() => handleDownload(att)}
                  >
                    Tải xuống
                  </Button>
                  <Button
                    variant="danger-subtle"
                    size="sm"
                    loading={deleteAttachmentMutation.isPending}
                    onClick={() => handleDeleteAttachment(att.id)}
                  >
                    Xóa
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
