import { useMemo, useState } from "react";
import {
  TRANSACTION_KIND_MAP,
  useCategories,
  useSubcategories,
} from "@/features/transactions";
import {
  Button,
  EmptyState,
  ErrorState,
  FormError,
  Modal,
  Spinner,
} from "@/shared/components";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { BATCH_STATUS_MAP, ROW_STATUS_MAP } from "../constants";
import { importErrorMessage } from "../errorMessages";
import { useCancelImport, useConfirmImport, useImportBatch } from "../hooks";

function ValidRowCategoryPicker({
  row,
  categories,
  choice,
  onChangeChoice,
  disabled,
}) {
  const catId = choice?.category_id ? Number(choice.category_id) : null;
  const { data: subcategories = [], isLoading: loadingSubs } = useSubcategories(
    catId
  );

  const matchingCategories = useMemo(
    () => categories.filter((c) => c.kind === row.kind && c.is_active),
    [categories, row.kind]
  );

  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
      <select
        value={choice?.category_id ?? ""}
        disabled={disabled}
        onChange={(e) => {
          const nextCat = e.target.value;
          onChangeChoice(row.id, {
            category_id: nextCat,
            subcategory_id: "",
          });
        }}
        aria-label={`Danh mục dòng ${row.row_number}`}
        className="h-8 min-w-36 rounded-lg border border-border-strong bg-surface px-2 text-xs text-ink-primary focus:border-brand focus:outline-none disabled:bg-surface-subtle"
      >
        <option value="">-- Không gắn danh mục --</option>
        {matchingCategories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.icon ? `${c.icon} ` : ""}
            {c.name}
          </option>
        ))}
      </select>

      {catId && (
        <select
          value={choice?.subcategory_id ?? ""}
          disabled={disabled || loadingSubs}
          onChange={(e) => {
            onChangeChoice(row.id, {
              category_id: String(catId),
              subcategory_id: e.target.value,
            });
          }}
          aria-label={`Danh mục con dòng ${row.row_number}`}
          className={[
            "h-8 min-w-36 rounded-lg border bg-surface px-2 text-xs text-ink-primary focus:border-brand focus:outline-none disabled:bg-surface-subtle",
            !choice?.subcategory_id ? "border-warning" : "border-border-strong",
          ].join(" ")}
        >
          <option value="">
            {loadingSubs
              ? "Đang tải..."
              : subcategories.length === 0
                ? "Chưa có mục con (cần tạo ở Danh mục)"
                : "-- Chọn mục con * --"}
          </option>
          {subcategories.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export default function ImportBatchReviewModal({
  batchId,
  accountMap = {},
  onClose,
  onConfirmed,
}) {
  const [rowStatusFilter, setRowStatusFilter] = useState("all");
  const [choices, setChoices] = useState({});
  const [actionError, setActionError] = useState("");

  const {
    data: batch,
    isLoading,
    isError,
    error,
    refetch,
  } = useImportBatch(batchId, Boolean(batchId));

  const { data: categories = [] } = useCategories();
  const confirmMutation = useConfirmImport();
  const cancelMutation = useCancelImport();

  const isBusy = confirmMutation.isPending || cancelMutation.isPending;

  const account = batch ? accountMap[batch.account_id] : null;
  const currency = account?.currency_code ?? "VND";
  const isStaged = batch?.status === "staged";

  const rows = useMemo(() => batch?.rows ?? [], [batch?.rows]);

  const filteredRows = useMemo(() => {
    if (rowStatusFilter === "all") return rows;
    return rows.filter((r) => r.status === rowStatusFilter);
  }, [rows, rowStatusFilter]);

  function handleUpdateChoice(rowId, next) {
    setActionError("");
    setChoices((prev) => {
      if (!next.category_id) {
        const copy = { ...prev };
        delete copy[rowId];
        return copy;
      }
      return { ...prev, [rowId]: next };
    });
  }

  function handleConfirm() {
    if (!batch) return;
    setActionError("");

    const formattedChoices = [];
    for (const r of rows) {
      if (r.status !== "valid") continue;
      const picked = choices[r.id];
      if (!picked?.category_id) continue;
      if (!picked.subcategory_id) {
        setActionError(
          `Dòng #${r.row_number}: Khi chọn danh mục, vui lòng chọn thêm Danh mục con tương ứng (hoặc chuyển lại "-- Không gắn danh mục --").`
        );
        return;
      }
      formattedChoices.push({
        row_id: r.id,
        category_id: Number(picked.category_id),
        subcategory_id: Number(picked.subcategory_id),
      });
    }

    confirmMutation.mutate(
      { batchId: batch.id, categoryChoices: formattedChoices },
      {
        onSuccess: (res) => {
          onConfirmed?.(res);
          onClose();
        },
        onError: (err) => setActionError(importErrorMessage(err)),
      }
    );
  }

  function handleCancelBatch() {
    if (!batch) return;
    setActionError("");
    cancelMutation.mutate(batch.id, {
      onSuccess: () => onClose(),
      onError: (err) => setActionError(importErrorMessage(err)),
    });
  }

  if (!batchId) return null;

  const batchStatusInfo = batch
    ? BATCH_STATUS_MAP[batch.status] ?? {
        label: batch.status,
        badgeClass: "border-border bg-surface-subtle text-ink-secondary",
      }
    : null;

  return (
    <Modal
      title={batch ? `Chi tiết lô sao kê — ${batch.file_name}` : "Chi tiết lô sao kê"}
      subtitle={
        batch ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Ví: {account?.name ?? batch.account_id}</span>
            <span>•</span>
            <span>Hết hạn nháp: {formatDateTime(batch.expires_at)}</span>
          </span>
        ) : undefined
      }
      titleId="import-batch-review-title"
      size="xl"
      onClose={onClose}
      disableClose={isBusy}
    >
      {isLoading && <Spinner label="Đang tải dữ liệu lô sao kê..." />}

      {isError && (
        <ErrorState
          message={importErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && batch && (
        <div className="space-y-4">
          {/* Thống kê tổng quan 4 chỉ số */}
          <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs text-ink-secondary">Tổng số dòng</p>
                {batchStatusInfo && (
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${batchStatusInfo.badgeClass}`}
                  >
                    {batchStatusInfo.label}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xl font-semibold text-ink-primary tabular-nums">
                {batch.total_rows}
              </p>
            </div>

            <div className="px-4 py-3">
              <p className="text-xs text-ink-secondary">Hợp lệ (Sẵn sàng ghi)</p>
              <p className="mt-1 text-xl font-semibold text-income tabular-nums">
                {batch.valid_rows}
              </p>
            </div>

            <div className="px-4 py-3">
              <p className="text-xs text-ink-secondary">Trùng lặp (Bỏ qua)</p>
              <p className="mt-1 text-xl font-semibold text-warning tabular-nums">
                {batch.duplicate_rows}
              </p>
            </div>

            <div className="px-4 py-3">
              <p className="text-xs text-ink-secondary">Lỗi định dạng</p>
              <p className="mt-1 text-xl font-semibold text-danger tabular-nums">
                {batch.invalid_rows}
              </p>
            </div>
          </div>

          {/* Thanh lọc trạng thái dòng */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3 py-2">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: "all", label: `Tất cả (${rows.length})` },
                { id: "valid", label: `Hợp lệ (${batch.valid_rows})` },
                { id: "duplicate", label: `Trùng (${batch.duplicate_rows})` },
                { id: "invalid", label: `Lỗi (${batch.invalid_rows})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRowStatusFilter(tab.id)}
                  className={[
                    "inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors",
                    rowStatusFilter === tab.id
                      ? "bg-brand-soft text-brand"
                      : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
                  ].join(" ")}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {isStaged && batch.valid_rows > 0 && (
              <p className="text-xs text-ink-secondary">
                Tùy chọn gắn Danh mục + Danh mục con trước khi xác nhận ghi sổ
              </p>
            )}
          </div>

          <FormError message={actionError} />

          {filteredRows.length === 0 ? (
            <EmptyState text="Không có dòng dữ liệu nào ở bộ lọc này." />
          ) : (
            <div className="max-h-96 overflow-auto rounded-xl border border-border bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Trạng thái</th>
                    <th className="px-3 py-2.5">Ngày</th>
                    <th className="px-3 py-2.5">Loại</th>
                    <th className="px-3 py-2.5 text-right">Số tiền</th>
                    <th className="px-3 py-2.5">Nội dung / Lỗi</th>
                    {isStaged && <th className="px-3 py-2.5">Phân loại danh mục</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredRows.map((row) => {
                    const rowStatus = ROW_STATUS_MAP[row.status] ?? {
                      label: row.status,
                      badgeClass:
                        "border-border bg-surface-subtle text-ink-secondary",
                    };
                    const kindInfo = row.kind
                      ? TRANSACTION_KIND_MAP[row.kind]
                      : null;

                    return (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-surface-hover/50"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-ink-muted">
                          {row.row_number}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${rowStatus.badgeClass}`}
                          >
                            {rowStatus.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-ink-secondary tabular-nums">
                          {row.tx_date ? formatDate(row.tx_date) : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {kindInfo ? (
                            <span
                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${kindInfo.badgeClass}`}
                            >
                              {kindInfo.label}
                            </span>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td
                          className={[
                            "whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums",
                            row.kind === "expense"
                              ? "text-expense"
                              : row.kind === "income"
                                ? "text-income"
                                : "text-ink-muted",
                          ].join(" ")}
                        >
                          {row.amount != null
                            ? `${row.kind === "expense" ? "-" : "+"}${formatMoney(row.amount, currency)}`
                            : "—"}
                        </td>
                        <td className="max-w-xs px-3 py-2.5">
                          {row.status === "invalid" ? (
                            <span className="font-medium text-danger">
                              {row.error_message || "Dữ liệu dòng không hợp lệ"}
                            </span>
                          ) : (
                            <div>
                              <p className="truncate font-medium text-ink-primary">
                                {row.merchant || row.description || "—"}
                              </p>
                              {row.merchant && row.description && (
                                <p className="truncate text-ink-secondary">
                                  {row.description}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        {isStaged && (
                          <td className="px-3 py-2.5">
                            {row.status === "valid" ? (
                              <ValidRowCategoryPicker
                                row={row}
                                categories={categories}
                                choice={choices[row.id]}
                                onChangeChoice={handleUpdateChoice}
                                disabled={isBusy}
                              />
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <div>
              {batch.status !== "confirmed" && (
                <Button
                  variant="danger-subtle"
                  loading={cancelMutation.isPending}
                  disabled={confirmMutation.isPending}
                  onClick={handleCancelBatch}
                >
                  Hủy lô nháp
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={onClose} disabled={isBusy}>
                Đóng
              </Button>
              {isStaged && (
                <Button
                  variant="primary"
                  loading={confirmMutation.isPending}
                  disabled={batch.valid_rows === 0 || cancelMutation.isPending}
                  onClick={handleConfirm}
                >
                  Xác nhận ghi sổ ({batch.valid_rows} dòng)
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
