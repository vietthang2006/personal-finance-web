import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  UploadCloud,
  X,
} from "lucide-react";
import { useAccounts } from "@/features/accounts";
import {
  Badge,
  Button,
  Card,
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
import { MAX_IMPORT_SIZE_BYTES } from "../constants";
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

const STATUS_BADGE = {
  staged: { label: "Chờ duyệt", variant: "warning", icon: Clock },
  confirmed: { label: "Đã ghi sổ", variant: "income", icon: Check },
  expired: { label: "Hết hạn", variant: "neutral", icon: Clock },
  failed: { label: "Lỗi", variant: "danger", icon: AlertCircle },
};

const STEPPER_STAGES = [
  { key: "upload", label: "Tải lên" },
  { key: "parse", label: "Phân tích" },
  { key: "staged", label: "Chờ duyệt" },
  { key: "confirmed", label: "Đã ghi sổ" },
];

function BatchStepper({ status }) {
  const isFailed = status === "failed";
  const isExpired = status === "expired";
  const activeIndex =
    status === "confirmed" ? 3 : status === "staged" ? 2 : isExpired ? 2 : 1;

  return (
    <ol
      aria-label="Tiến trình lô sao kê"
      className="flex flex-wrap items-center gap-2 sm:gap-3"
    >
      {STEPPER_STAGES.map((stage, idx) => {
        const done =
          status === "confirmed"
            ? true
            : !isFailed && !isExpired && idx < activeIndex;
        const current = idx === activeIndex;
        const failedStep = isFailed && idx === activeIndex;

        return (
          <li key={stage.key} className="flex items-center gap-2">
            <span
              className={[
                "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                failedStep
                  ? "bg-danger text-white"
                  : done
                    ? "bg-brand-600 text-white"
                    : current
                      ? isExpired
                        ? "bg-brand-100 text-ink-muted"
                        : "bg-brand-100 text-brand-700 ring-2 ring-brand-600"
                      : "bg-brand-100/70 text-ink-muted",
              ].join(" ")}
              aria-hidden="true"
            >
              {done ? <Check className="size-3" strokeWidth={2.5} /> : idx + 1}
            </span>
            <span
              className={[
                "text-xs",
                failedStep
                  ? "font-semibold text-danger"
                  : done || current
                    ? "font-medium text-ink-primary"
                    : "text-ink-muted",
              ].join(" ")}
            >
              {stage.label}
            </span>
            {idx < STEPPER_STAGES.length - 1 && (
              <span
                className={[
                  "hidden h-0.5 w-6 rounded-full sm:inline-block",
                  idx < activeIndex && !isFailed ? "bg-brand-500" : "bg-brand-100",
                ].join(" ")}
                aria-hidden="true"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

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
  const [isDragging, setIsDragging] = useState(false);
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

  function validateAndSetFile(file, resetInput) {
    setUploadError("");
    setConfirmBanner("");
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
      setUploadError("Chỉ hỗ trợ tệp sao kê định dạng .csv hoặc .xlsx.");
      if (resetInput) resetInput();
      return;
    }
    if (file.size > MAX_IMPORT_SIZE_BYTES) {
      setUploadError("Dung lượng tệp vượt quá giới hạn tối đa 10MB.");
      if (resetInput) resetInput();
      return;
    }
    setSelectedFile(file);
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0] ?? null;
    validateAndSetFile(file, () => {
      e.target.value = "";
    });
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0] ?? null;
    validateAndSetFile(file);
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
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.015em] text-ink-primary sm:text-[32px]">
            Nhập sao kê
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Tải tệp CSV/XLSX để phân tích trùng lặp, phân loại danh mục và xác nhận ghi sổ.
          </p>
        </div>

        <Button variant="secondary" onClick={downloadSampleCsv}>
          <Download className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Tải tệp CSV mẫu</span>
        </Button>
      </header>

      {/* Vùng tải tệp sao kê bo 24px */}
      <Card as="form" onSubmit={handlePreviewSubmit} tint="default" padding="md">
        <FormError message={uploadError} />

        {confirmBanner && (
          <p className="mb-4 rounded-2xl bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
            {confirmBanner}
          </p>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <label
              htmlFor="imp-file"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={[
                "flex cursor-pointer flex-col items-center justify-center rounded-[24px] px-6 py-8 text-center transition-colors duration-200",
                isDragging
                  ? "bg-brand-100 ring-2 ring-brand-600"
                  : "bg-brand-50 hover:bg-brand-100/70",
              ].join(" ")}
            >
              <span
                className="mb-3 flex size-14 items-center justify-center rounded-full bg-shell text-brand-600 shadow-xs"
                aria-hidden="true"
              >
                <UploadCloud className="size-7" strokeWidth={1.75} />
              </span>

              {selectedFile ? (
                <>
                  <p className="text-sm font-semibold text-ink-primary">
                    {selectedFile.name}
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Bấm để chọn tệp khác
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-ink-primary">
                    Kéo thả tệp sao kê vào đây hoặc bấm để chọn
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Hỗ trợ .csv (UTF-8) và .xlsx tối đa 10 MB · Cột bắt buộc:{" "}
                    <span className="font-mono text-ink-secondary">
                      transaction_date, kind, amount
                    </span>
                  </p>
                </>
              )}

              <input
                id="imp-file"
                type="file"
                accept=".csv,.xlsx"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-col justify-between gap-4 lg:col-span-5">
            <Select
              id="imp-account"
              label="Ví nhận sao kê *"
              className="bg-shell"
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

            <Button
              type="submit"
              block
              loading={previewMutation.isPending}
              disabled={!effectiveUploadAccountId || !selectedFile}
            >
              Phân tích & Xem trước lô
            </Button>

            <p className="text-xs text-ink-muted">
              Các lô nháp chờ duyệt có hiệu lực trong vòng 24 giờ kể từ lúc tải lên.
            </p>
          </div>
        </div>
      </Card>

      {/* Lịch sử lô sao kê */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48">
              <Select
                id="f-imp-acc"
                label="Lọc lịch sử theo ví"
                size="sm"
                className="bg-shell"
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
              <Button variant="ghost" size="sm" onClick={() => resetFilters()}>
                <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Xóa lọc</span>
              </Button>
            )}
          </div>
        </div>

        {isLoading && <Spinner label="Đang tải lịch sử lô sao kê…" />}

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
          <div className="space-y-4">
            {batches.map((b) => {
              const acc = accountMap[b.account_id];
              const st = STATUS_BADGE[b.status] ?? {
                label: b.status,
                variant: "neutral",
                icon: Clock,
              };
              const StatusIcon = st.icon;

              return (
                <Card key={b.id} tint="default" padding="md" className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-shell text-brand-700 shadow-2xs"
                        aria-hidden="true"
                      >
                        <FileSpreadsheet className="size-5" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-semibold text-ink-primary">
                            {b.file_name}
                          </h3>
                          <Badge
                            variant={st.variant}
                            icon={<StatusIcon strokeWidth={2} />}
                          >
                            {st.label}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-ink-muted tabular-nums">
                          {acc?.name ?? b.account_id} · Tạo lúc{" "}
                          {formatDateTime(b.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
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
                  </div>

                  {/* Stepper trạng thái lô */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-shell px-4 py-3.5">
                    <BatchStepper status={b.status} />

                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="rounded-full bg-surface px-2.5 py-1 font-medium text-ink-primary">
                        Tổng {b.total_rows}
                      </span>
                      <span className="rounded-full bg-income-bg px-2.5 py-1 font-semibold text-income">
                        Hợp lệ {b.valid_rows}
                      </span>
                      <span className="rounded-full bg-warning-bg px-2.5 py-1 font-medium text-warning">
                        Trùng {b.duplicate_rows}
                      </span>
                      <span className="rounded-full bg-danger-bg px-2.5 py-1 font-medium text-danger">
                        Lỗi {b.invalid_rows}
                      </span>
                      {b.imported_rows > 0 && (
                        <span className="rounded-full bg-brand-100 px-2.5 py-1 font-semibold text-brand-700">
                          Đã ghi {b.imported_rows}
                        </span>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}

            {(page > 1 || batches.length === PAGE_SIZE) && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-ink-secondary">
                <span className="tabular-nums">
                  Trang {page} · Hiển thị {batches.length} lô sao kê
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setFilters({ page: String(page - 1) })}
                  >
                    <ChevronLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>Trước</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={batches.length < PAGE_SIZE}
                    onClick={() => setFilters({ page: String(page + 1) })}
                  >
                    <span>Sau</span>
                    <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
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
