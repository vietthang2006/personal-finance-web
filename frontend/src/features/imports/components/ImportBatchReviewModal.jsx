import { useMemo, useState } from "react";
import {
  useCategories,
  useSubcategories,
} from "@/features/transactions";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormError,
  Modal,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { importErrorMessage } from "../errorMessages";
import { useCancelImport, useConfirmImport, useImportBatch } from "../hooks";

function getBatchBadge(status, isEn) {
  const map = {
    staged: { label: isEn ? "Pending review" : "Chờ duyệt", variant: "warning" },
    confirmed: { label: isEn ? "Recorded" : "Đã ghi sổ", variant: "income" },
    expired: { label: isEn ? "Expired" : "Hết hạn", variant: "neutral" },
    failed: { label: isEn ? "Failed" : "Lỗi", variant: "danger" },
  };
  return map[status] ?? { label: status, variant: "neutral" };
}

function getRowBadge(status, isEn) {
  const map = {
    valid: { label: isEn ? "Valid" : "Hợp lệ", variant: "income" },
    imported: { label: isEn ? "Recorded" : "Đã ghi sổ", variant: "brand" },
    duplicate: { label: isEn ? "Duplicate" : "Trùng lặp", variant: "warning" },
    invalid: { label: isEn ? "Invalid" : "Không hợp lệ", variant: "danger" },
  };
  return map[status] ?? { label: status, variant: "neutral" };
}

function ValidRowCategoryPicker({
  row,
  categories,
  choice,
  onChangeChoice,
  disabled,
  isEn,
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
        aria-label={isEn ? `Category for row ${row.row_number}` : `Danh mục dòng ${row.row_number}`}
        className="h-8 min-w-36 rounded-[10px] border border-border bg-shell px-3 text-xs text-ink-primary focus:border-border-focus focus:outline-none disabled:bg-brand-50"
      >
        <option value="">
          {row.kind === "expense"
            ? isEn
              ? "-- Default (Expense) --"
              : "-- Mặc định (Chi tiêu) --"
            : row.kind === "income"
              ? isEn
                ? "-- Default (Income) --"
                : "-- Mặc định (Thu nhập) --"
              : isEn
                ? "-- Default by type --"
                : "-- Mặc định theo loại giao dịch --"}
        </option>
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
          aria-label={
            isEn ? `Subcategory for row ${row.row_number}` : `Danh mục con dòng ${row.row_number}`
          }
          className={[
            "h-8 min-w-36 rounded-[10px] border bg-shell px-3 text-xs text-ink-primary focus:border-border-focus focus:outline-none disabled:bg-brand-50",
            !choice?.subcategory_id ? "border-warning" : "border-border",
          ].join(" ")}
        >
          <option value="">
            {loadingSubs
              ? isEn
                ? "Loading…"
                : "Đang tải…"
              : subcategories.length === 0
                ? isEn
                  ? "No subcategories"
                  : "Chưa có mục con"
                : isEn
                  ? "-- Select subcategory * --"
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
  const { lang } = useI18n();
  const isEn = lang === "en";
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
          isEn
            ? `Row #${r.row_number}: When selecting a category, please also choose a matching Subcategory (or switch back to default).`
            : `Dòng #${r.row_number}: Khi chọn danh mục, vui lòng chọn thêm Danh mục con tương ứng (hoặc chuyển lại "-- Mặc định --").`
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

  const batchStatusInfo = batch ? getBatchBadge(batch.status, isEn) : null;

  return (
    <Modal
      title={
        batch
          ? isEn
            ? `Statement Batch Details — ${batch.file_name}`
            : `Chi tiết lô sao kê — ${batch.file_name}`
          : isEn
            ? "Statement Batch Details"
            : "Chi tiết lô sao kê"
      }
      subtitle={
        batch ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>
              {isEn ? "Wallet:" : "Ví:"} {account?.name ?? batch.account_id}
            </span>
            <span>·</span>
            <span>
              {isEn ? "Draft expires:" : "Hết hạn nháp:"} {formatDateTime(batch.expires_at)}
            </span>
            {batchStatusInfo && (
              <Badge variant={batchStatusInfo.variant}>
                {batchStatusInfo.label}
              </Badge>
            )}
          </span>
        ) : undefined
      }
      titleId="import-batch-review-title"
      size="xl"
      onClose={onClose}
      disableClose={isBusy}
    >
      {isLoading && (
        <Spinner
          label={isEn ? "Loading statement batch…" : "Đang tải dữ liệu lô sao kê…"}
        />
      )}

      {isError && (
        <ErrorState
          message={importErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && batch && (
        <div className="space-y-4">
          {/* 3 ô thống kê sắc cạnh 0px */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[10px] border border-income-border border-t-2 border-t-income bg-income-bg px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">
                {isEn ? "Valid (Ready to record)" : "Hợp lệ (Sẵn sàng ghi)"}
              </p>
              <p className="mt-1 text-2xl font-bold text-income tabular-nums">
                {batch.valid_rows}
              </p>
            </div>

            <div className="rounded-[10px] border border-warning-border border-t-2 border-t-warning bg-warning-bg px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">
                {isEn ? "Duplicate (Skipped)" : "Trùng lặp (Bỏ qua)"}
              </p>
              <p className="mt-1 text-2xl font-bold text-warning tabular-nums">
                {batch.duplicate_rows}
              </p>
            </div>

            <div className="rounded-[10px] border border-danger-border border-t-2 border-t-danger bg-danger-bg px-4 py-3.5">
              <p className="text-xs font-medium text-ink-secondary">
                {isEn ? "Format errors" : "Lỗi định dạng"}
              </p>
              <p className="mt-1 text-2xl font-bold text-danger tabular-nums">
                {batch.invalid_rows}
              </p>
            </div>
          </div>

          {/* Bộ lọc dòng dạng SegmentedControl */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              ariaLabel={
                isEn
                  ? "Filter statement rows by status"
                  : "Lọc dòng sao kê theo trạng thái"
              }
              size="sm"
              value={rowStatusFilter}
              onChange={setRowStatusFilter}
              options={[
                { value: "all", label: isEn ? "All" : "Tất cả", count: rows.length },
                { value: "valid", label: isEn ? "Valid" : "Hợp lệ", count: batch.valid_rows },
                {
                  value: "duplicate",
                  label: isEn ? "Duplicate" : "Trùng",
                  count: batch.duplicate_rows,
                },
                { value: "invalid", label: isEn ? "Error" : "Lỗi", count: batch.invalid_rows },
              ]}
            />

            {isStaged && batch.valid_rows > 0 && (
              <p className="text-xs text-ink-muted">
                {isEn
                  ? "You can assign Category + Subcategory before confirming"
                  : "Có thể gắn Danh mục + Mục con trước khi xác nhận"}
              </p>
            )}
          </div>

          <FormError message={actionError} />

          {filteredRows.length === 0 ? (
            <EmptyState
              text={
                isEn
                  ? "No rows match this filter."
                  : "Không có dòng dữ liệu nào ở bộ lọc này."
              }
            />
          ) : (
            <div className="max-h-96 overflow-auto rounded-[10px] border border-border-soft bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-surface text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-3.5 py-3 font-medium">#</th>
                    <th className="px-3.5 py-3 font-medium">
                      {isEn ? "Status" : "Trạng thái"}
                    </th>
                    <th className="px-3.5 py-3 font-medium">
                      {isEn ? "Date" : "Ngày"}
                    </th>
                    <th className="px-3.5 py-3 text-right font-medium">
                      {isEn ? "Amount" : "Số tiền"}
                    </th>
                    <th className="px-3.5 py-3 font-medium">
                      {isEn ? "Description / Error" : "Nội dung / Lỗi"}
                    </th>
                    {isStaged && (
                      <th className="px-3.5 py-3 font-medium">
                        {isEn ? "Category assignment" : "Phân loại danh mục"}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft/70">
                  {filteredRows.map((row) => {
                    const rowStatus = getRowBadge(row.status, isEn);

                    return (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-shell"
                      >
                        <td className="whitespace-nowrap px-3.5 py-3 font-mono text-ink-muted">
                          {row.row_number}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3">
                          <Badge variant={rowStatus.variant}>
                            {rowStatus.label}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-ink-secondary tabular-nums">
                          {row.tx_date ? formatDate(row.tx_date) : "—"}
                        </td>
                        <td
                          className={[
                            "whitespace-nowrap px-3.5 py-3 text-right font-semibold tabular-nums",
                            row.kind === "expense"
                              ? "text-expense"
                              : row.kind === "income"
                                ? "text-income"
                                : "text-ink-muted",
                          ].join(" ")}
                        >
                          {row.amount != null
                            ? `${row.kind === "expense" ? "−" : "+"}${formatMoney(row.amount, currency)}`
                            : "—"}
                        </td>
                        <td className="max-w-xs px-3.5 py-3">
                          {row.status === "invalid" ? (
                            <span className="font-medium text-danger">
                              {row.error_message ||
                                (isEn ? "Invalid row data" : "Dữ liệu dòng không hợp lệ")}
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
                          <td className="px-3.5 py-3">
                            {row.status === "valid" ? (
                              <ValidRowCategoryPicker
                                row={row}
                                categories={categories}
                                choice={choices[row.id]}
                                onChangeChoice={handleUpdateChoice}
                                disabled={isBusy}
                                isEn={isEn}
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

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border-soft pt-4">
            <div>
              {batch.status !== "confirmed" && (
                <Button
                  variant="danger-subtle"
                  loading={cancelMutation.isPending}
                  disabled={confirmMutation.isPending}
                  onClick={handleCancelBatch}
                >
                  {isEn ? "Cancel draft batch" : "Hủy lô nháp"}
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <Button variant="secondary" onClick={onClose} disabled={isBusy}>
                {isEn ? "Close" : "Đóng"}
              </Button>
              {isStaged && (
                <Button
                  variant="primary"
                  loading={confirmMutation.isPending}
                  disabled={batch.valid_rows === 0 || cancelMutation.isPending}
                  onClick={handleConfirm}
                >
                  {isEn
                    ? `Confirm & record (${batch.valid_rows} rows)`
                    : `Xác nhận ghi sổ (${batch.valid_rows} dòng)`}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
