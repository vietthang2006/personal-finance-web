import { useMemo, useState } from "react";
import { useAccounts } from "@/features/accounts";
import {
  Button,
  EmptyState,
  ErrorState,
  FormError,
  Select,
  Spinner,
} from "@/shared/components";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import ImportBatchReviewModal from "../components/ImportBatchReviewModal";
import { BATCH_STATUS_MAP, MAX_IMPORT_SIZE_BYTES } from "../constants";
import { importErrorMessage } from "../errorMessages";
import {
  useCancelImport,
  useImportBatches,
  usePreviewImport,
} from "../hooks";

const PAGE_SIZE = 20;

const URL_DEFAULTS = {
  account_id: "",
  page: "1",
};

function downloadSampleCsv() {
  const sample = [
    "transaction_date,kind,amount,merchant,description",
    "2026-11-25,expense,65000,Highlands Coffee,Cafe sang",
    "2026-11-26,expense,185000,Grab,Di chuyen cong tac",
    "2026-11-27,income,15000000,Cong ty ABC,Luong thang 11",
  ].join("\n");

  const blob = new Blob([`\uFEFF${sample}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mau-sao-ke-giao-dich.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function ImportsPage() {
  const [filters, setFilters, resetFilters] = useUrlFilters(URL_DEFAULTS);
  const page = Math.max(1, Number(filters.page) || 1);

  const { data: accountsData, isLoading: loadingAccounts } = useAccounts({
    includeArchived: true,
  });
  const allAccounts = useMemo(
    () => accountsData?.accounts ?? [],
    [accountsData?.accounts]
  );
  const activeAccounts = useMemo(
    () => allAccounts.filter((a) => !a.is_archived),
    [allAccounts]
  );
  const accountMap = useMemo(
    () => Object.fromEntries(allAccounts.map((a) => [a.id, a])),
    [allAccounts]
  );

  const [selectedAccountId, setSelectedAccountId] = useState("");
  const effectiveUploadAccountId =
    selectedAccountId || activeAccounts[0]?.id || "";

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [confirmBanner, setConfirmBanner] = useState("");
  const [reviewingBatchId, setReviewingBatchId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const previewMutation = usePreviewImport();
  const cancelMutation = useCancelImport();

  const batchQueryParams = useMemo(
    () => ({
      account_id: filters.account_id || undefined,
      offset: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    }),
    [filters.account_id, page]
  );

  const {
    data: batches = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useImportBatches(batchQueryParams);

  function handleFileChange(e) {
    const file = e.target.files?.[0] ?? null;
    setUploadError("");
    setConfirmBanner("");
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
      setUploadError("Chỉ hỗ trợ tệp sao kê định dạng .csv hoặc .xlsx.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMPORT_SIZE_BYTES) {
      setUploadError("Dung lượng tệp vượt quá giới hạn tối đa 10MB.");
      e.target.value = "";
      return;
    }
    setSelectedFile(file);
  }

  function handlePreviewSubmit(e) {
    e.preventDefault();
    setUploadError("");
    setConfirmBanner("");

    if (!effectiveUploadAccountId) {
      setUploadError("Vui lòng chọn ví đang hoạt động để nhận sao kê.");
      return;
    }
    if (!selectedFile) {
      setUploadError("Vui lòng chọn tệp CSV hoặc XLSX cần tải lên.");
      return;
    }

    previewMutation.mutate(
      { accountId: effectiveUploadAccountId, file: selectedFile },
      {
        onSuccess: (preview) => {
          setSelectedFile(null);
          setReviewingBatchId(preview.id);
        },
        onError: (err) => setUploadError(importErrorMessage(err)),
      }
    );
  }

  function handleQuickCancel(batchId) {
    setUploadError("");
    setCancellingId(batchId);
    cancelMutation.mutate(batchId, {
      onError: (err) => setUploadError(importErrorMessage(err)),
      onSettled: () => setCancellingId(null),
    });
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
            Nhập sao kê ngân hàng
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Quy trình nạp giao dịch 2 pha an toàn: Tải tệp đối soát nháp → Kiểm tra
            trùng lặp & phân loại → Xác nhận ghi sổ.
          </p>
        </div>

        <Button variant="secondary" onClick={downloadSampleCsv}>
          Tải file CSV mẫu
        </Button>
      </header>

      {/* Pha 1: Tải file sao kê lên để Preview */}
      <form
        onSubmit={handlePreviewSubmit}
        className="rounded-xl border border-border bg-surface p-5"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-ink-primary">
              Bước 1 — Tải tệp sao kê để kiểm tra trước
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Hỗ trợ <code>.csv</code> (UTF-8) và <code>.xlsx</code> tối đa 10MB
              (10.000 dòng). Các cột bắt buộc:{" "}
              <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px]">
                transaction_date
              </code>
              ,{" "}
              <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px]">
                kind
              </code>{" "}
              (income/expense),{" "}
              <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px]">
                amount
              </code>
              .
            </p>
          </div>
        </div>

        <FormError message={uploadError} />

        {confirmBanner && (
          <p className="mb-4 rounded-lg border border-income-border bg-income-soft px-3.5 py-2.5 text-xs font-medium text-income">
            {confirmBanner}
          </p>
        )}

        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <Select
              id="imp-account"
              label="Ví nhận sao kê *"
              value={effectiveUploadAccountId}
              disabled={loadingAccounts || activeAccounts.length === 0}
              onChange={(e) => setSelectedAccountId(e.target.value)}
            >
              {activeAccounts.length === 0 ? (
                <option value="">Chưa có ví hoạt động — Hãy tạo ví trước</option>
              ) : (
                activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatMoney(acc.current_balance, acc.currency_code)})
                  </option>
                ))
              )}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-5">
            <label
              htmlFor="imp-file"
              className="text-[13px] font-medium text-ink-primary"
            >
              Tệp sao kê (.csv, .xlsx) *
            </label>
            <input
              id="imp-file"
              type="file"
              accept=".csv,.xlsx"
              onChange={handleFileChange}
              className="flex h-9 w-full cursor-pointer items-center rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs text-ink-secondary file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-brand-soft file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-brand hover:border-ink-muted/70"
            />
          </div>

          <div className="md:col-span-2">
            <Button
              type="submit"
              block
              loading={previewMutation.isPending}
              disabled={!effectiveUploadAccountId || !selectedFile}
            >
              Xem trước lô
            </Button>
          </div>
        </div>
      </form>

      {/* Lịch sử các đợt Import */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-surface p-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48">
              <Select
                id="f-imp-acc"
                label="Lọc lịch sử theo ví"
                size="sm"
                value={filters.account_id}
                onChange={(e) =>
                  setFilters({ account_id: e.target.value, page: "1" })
                }
              >
                <option value="">Tất cả ví</option>
                {allAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>

            {filters.account_id && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => resetFilters()}
              >
                Xóa lọc
              </Button>
            )}
          </div>

          <p className="text-xs text-ink-muted">
            Các lô nháp chờ duyệt có hiệu lực trong vòng 24 giờ
          </p>
        </div>

        {isLoading && <Spinner label="Đang tải lịch sử lô sao kê..." />}

        {isError && (
          <ErrorState
            message={importErrorMessage(error)}
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && batches.length === 0 && (
          <EmptyState text="Chưa có đợt nhập sao kê nào." />
        )}

        {!isLoading && !isError && batches.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Tệp sao kê</th>
                    <th className="px-4 py-3">Ví</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Tổng / Hợp lệ / Trùng / Lỗi</th>
                    <th className="px-4 py-3 text-right">Đã ghi sổ</th>
                    <th className="px-4 py-3">Thời gian tạo</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {batches.map((b) => {
                    const acc = accountMap[b.account_id];
                    const statusInfo = BATCH_STATUS_MAP[b.status] ?? {
                      label: b.status,
                      badgeClass:
                        "border-border bg-surface-subtle text-ink-secondary",
                    };

                    return (
                      <tr
                        key={b.id}
                        className="transition-colors hover:bg-surface-hover/60"
                      >
                        <td className="px-4 py-3 font-medium text-ink-primary">
                          {b.file_name}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                          {acc?.name ?? b.account_id}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusInfo.badgeClass}`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">
                          <span className="font-medium text-ink-primary">
                            {b.total_rows}
                          </span>{" "}
                          /{" "}
                          <span className="font-medium text-income">
                            {b.valid_rows}
                          </span>{" "}
                          /{" "}
                          <span className="text-warning">{b.duplicate_rows}</span> /{" "}
                          <span className="text-danger">{b.invalid_rows}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-ink-primary tabular-nums">
                          {b.imported_rows}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted tabular-nums">
                          {formatDateTime(b.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant={b.status === "staged" ? "primary" : "secondary"}
                              size="sm"
                              onClick={() => setReviewingBatchId(b.id)}
                            >
                              {b.status === "staged" ? "Duyệt & Ghi sổ" : "Xem chi tiết"}
                            </Button>
                            {b.status !== "confirmed" && (
                              <Button
                                variant="danger-subtle"
                                size="sm"
                                loading={cancellingId === b.id}
                                onClick={() => handleQuickCancel(b.id)}
                              >
                                Hủy
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {(page > 1 || batches.length === PAGE_SIZE) && (
              <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-ink-secondary">
                <span>
                  Trang {page} • Hiển thị {batches.length} lô sao kê
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setFilters({ page: String(page - 1) })}
                  >
                    Trang trước
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={batches.length < PAGE_SIZE}
                    onClick={() => setFilters({ page: String(page + 1) })}
                  >
                    Trang sau
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {reviewingBatchId && (
        <ImportBatchReviewModal
          batchId={reviewingBatchId}
          accountMap={accountMap}
          onClose={() => setReviewingBatchId(null)}
          onConfirmed={(res) => {
            setConfirmBanner(
              `Đã ghi sổ thành công ${res.imported_rows} giao dịch vào sổ cái!`
            );
          }}
        />
      )}
    </section>
  );
}
