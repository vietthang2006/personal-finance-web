import { useState } from "react";
import { Download, FileImage, FileText, Trash2, Upload, X } from "lucide-react";
import { Button, EmptyState, FormError, Modal, Select, Spinner } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDateTime } from "@/shared/lib/formatDate";
import { downloadAttachment } from "../api";
import {
  ALLOWED_ATTACHMENT_EXTENSIONS,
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
  const { lang } = useI18n();
  const isEn = lang === "en";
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
      setError(
        isEn
          ? `Each transaction can have at most ${MAX_ATTACHMENTS_PER_TX} attachments.`
          : `Mỗi giao dịch chỉ đính kèm tối đa ${MAX_ATTACHMENTS_PER_TX} tệp.`
      );
      return;
    }
    if (file.size === 0) {
      setError(
        isEn
          ? "Cannot upload an empty file (0 bytes)."
          : "Không thể tải lên tệp rỗng (0 byte)."
      );
      return;
    }
    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      setError(
        isEn
          ? "File size exceeds the 10MB limit."
          : "Dung lượng tệp vượt quá giới hạn tối đa 10MB."
      );
      return;
    }

    const lowerName = (file.name || "").toLowerCase();
    const hasAllowedExt = ALLOWED_ATTACHMENT_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext)
    );
    const normalizedMime = (file.type || "").split(";")[0].trim().toLowerCase();

    if (!hasAllowedExt || !ALLOWED_ATTACHMENT_TYPES.includes(normalizedMime)) {
      setError(
        isEn
          ? "Only valid .jpg, .jpeg, .png, or .pdf files are supported."
          : "Chỉ hỗ trợ tệp .jpg, .jpeg, .png hoặc .pdf hợp lệ."
      );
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
      setError(
        err.message ||
          (isEn ? "Could not download attachment." : "Không thể tải tệp đính kèm.")
      );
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
      title={isEn ? "Tags & Receipts" : "Nhãn & Hóa đơn đính kèm"}
      subtitle={
        transaction.merchant ||
        transaction.description ||
        (isEn ? "Transaction" : "Giao dịch")
      }
      titleId="tx-detail-title"
      size="lg"
      onClose={onClose}
    >
      <FormError message={error} />

      {/* Phần Nhãn */}
      <div className="mb-5 rounded-[10px] border border-border-soft bg-surface p-5">
        <h3 className="mb-3 text-sm font-semibold text-ink-primary">
          {isEn
            ? `Assigned tags (${txTags.length}/10)`
            : `Nhãn đã gắn (${txTags.length}/10)`}
        </h3>

        {loadingTags ? (
          <Spinner label={isEn ? "Loading tags…" : "Đang tải nhãn…"} />
        ) : (
          <div className="mb-3.5 flex flex-wrap gap-2">
            {txTags.length === 0 ? (
              <p className="text-xs text-ink-muted">
                {isEn ? "No tags assigned yet." : "Chưa gắn nhãn nào."}
              </p>
            ) : (
              txTags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-2 rounded-[10px] border border-border-soft bg-shell px-3 py-1.5 text-xs font-medium text-ink-primary shadow-2xs"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: tag.color }}
                    aria-hidden="true"
                  />
                  <span>{tag.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag.id)}
                    className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger focus-visible:outline-2 focus-visible:outline-brand-600"
                    aria-label={
                      isEn ? `Remove tag ${tag.name}` : `Gỡ nhãn ${tag.name}`
                    }
                  >
                    <X className="size-3" strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </span>
              ))
            )}
          </div>
        )}

        {availableTags.length > 0 && txTags.length < 10 && (
          <div className="flex items-center gap-2.5">
            <div className="flex-1">
              <Select
                size="sm"
                className="bg-shell"
                aria-label={isEn ? "Select a tag to assign" : "Chọn nhãn để gắn"}
                value={selectedTagId}
                onChange={(e) => setSelectedTagId(e.target.value)}
              >
                <option value="">
                  {isEn ? "-- Select tag to assign --" : "-- Chọn nhãn để gắn --"}
                </option>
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
              {isEn ? "Assign tag" : "Gắn nhãn"}
            </Button>
          </div>
        )}
      </div>

      {/* Phần Đính kèm hóa đơn dạng lưới thumbnail bo 16px */}
      <div className="rounded-[10px] border border-border-soft bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink-primary">
              {isEn
                ? `Receipts / Documents (${attachments.length}/${MAX_ATTACHMENTS_PER_TX})`
                : `Hóa đơn / Chứng từ (${attachments.length}/${MAX_ATTACHMENTS_PER_TX})`}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isEn
                ? "Supports .jpg, .jpeg, .png, .pdf — up to 10 MB per file"
                : "Hỗ trợ .jpg, .jpeg, .png, .pdf — tối đa 10 MB/tệp"}
            </p>
          </div>

          <label
            className={[
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-brand-border px-4 text-xs font-semibold text-white transition-[background-color,box-shadow] duration-200 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-border-focus",
              uploadDisabled
                ? "cursor-not-allowed bg-brand-600 opacity-55"
                : "cursor-pointer bg-brand-gradient shadow-glow hover:bg-brand-gradient-hover",
            ].join(" ")}
          >
            <Upload className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>
              {uploadMutation.isPending
                ? isEn
                  ? "Uploading…"
                  : "Đang tải lên…"
                : isEn
                  ? "Upload receipt"
                  : "Tải hóa đơn"}
            </span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              onChange={handleFileChange}
              disabled={uploadDisabled}
              className="sr-only"
            />
          </label>
        </div>

        {loadingAttachments && (
          <Spinner label={isEn ? "Loading receipts…" : "Đang tải danh sách hóa đơn…"} />
        )}

        {!loadingAttachments && attachments.length === 0 && (
          <EmptyState
            text={
              isEn
                ? "No receipts attached yet."
                : "Chưa có hóa đơn đính kèm nào."
            }
          />
        )}

        {!loadingAttachments && attachments.length > 0 && (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {attachments.map((att) => {
              const isPdf = att.file_name?.toLowerCase().endsWith(".pdf");
              const FileIcon = isPdf ? FileText : FileImage;
              return (
                <li
                  key={att.id}
                  className="flex flex-col justify-between gap-3 rounded-[10px] border border-border-soft bg-shell p-4 shadow-2xs"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="flex size-12 shrink-0 items-center justify-center rounded-[10px] border border-brand-border bg-brand-50 text-brand-700"
                      aria-hidden="true"
                    >
                      <FileIcon className="size-5" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-primary">
                        {att.file_name}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                        {(att.size_bytes / 1024).toFixed(1)} KB ·{" "}
                        {formatDateTime(att.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 border-t border-border-soft pt-2.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={downloadingId === att.id}
                      onClick={() => handleDownload(att)}
                    >
                      <Download className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>{isEn ? "Download" : "Tải xuống"}</span>
                    </Button>
                    <Button
                      variant="danger-subtle"
                      size="sm"
                      loading={deleteAttachmentMutation.isPending}
                      onClick={() => handleDeleteAttachment(att.id)}
                      aria-label={isEn ? `Delete ${att.file_name}` : `Xóa ${att.file_name}`}
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-5 flex justify-end border-t border-border-soft pt-4">
        <Button variant="secondary" onClick={onClose}>
          {isEn ? "Close" : "Đóng"}
        </Button>
      </div>
    </Modal>
  );
}
