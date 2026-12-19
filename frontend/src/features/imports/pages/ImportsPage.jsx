import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useAccounts } from "@/features/accounts";
import { useAuth } from "@/features/auth";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormError,
  Modal,
  PageContainer,
  PageHeader,
  RowActionsMenu,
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
import {
  STATEMENT_TEMPLATES,
  buildBidvSampleXlsxBlob,
  buildNormalizedImportFile,
  buildTechcombankSampleXlsxBlob,
  buildVietcombankSampleXlsxBlob,
  buildVietinbankSampleXlsxBlob,
  getStatementTemplate,
  isBankTemplate,
  parseBidvFile,
  parseTechcombankFile,
  parseVietcombankFile,
  parseVietinbankFile,
} from "../statementTemplates";

const PAGE_SIZE = 20;

const URL_DEFAULTS = {
  account_id: "",
  page: "1",
};

const STATUS_BADGE = {
  staged: { label: "Chờ duyệt", enLabel: "Pending review", variant: "warning", icon: Clock },
  confirmed: { label: "Đã ghi sổ", enLabel: "Confirmed", variant: "income", icon: Check },
  expired: { label: "Hết hạn", enLabel: "Expired", variant: "neutral", icon: Clock },
  failed: { label: "Lỗi", enLabel: "Failed", variant: "danger", icon: AlertCircle },
};

const STEPPER_STAGES = [
  { key: "upload", label: "Tải lên", enLabel: "Upload" },
  { key: "parse", label: "Phân tích", enLabel: "Parse" },
  { key: "staged", label: "Chờ duyệt", enLabel: "Pending" },
  { key: "confirmed", label: "Đã ghi sổ", enLabel: "Confirmed" },
];

function BatchStepper({ status, isEn }) {
  const isFailed = status === "failed";
  const isExpired = status === "expired";
  const activeIndex =
    status === "confirmed" ? 3 : status === "staged" ? 2 : isExpired ? 2 : 1;

  return (
    <ol
      aria-label={isEn ? "Statement batch progress" : "Tiến trình lô sao kê"}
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
              {isEn ? stage.enLabel : stage.label}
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

function downloadSampleFile(templateId = "standard") {
  let blob;
  let filename;

  if (templateId === "vietcombank") {
    blob = buildVietcombankSampleXlsxBlob();
    filename = "mau-sao-ke-vietcombank.xlsx";
  } else if (templateId === "techcombank") {
    blob = buildTechcombankSampleXlsxBlob();
    filename = "mau-sao-ke-techcombank.xlsx";
  } else if (templateId === "bidv") {
    blob = buildBidvSampleXlsxBlob();
    filename = "mau-sao-ke-bidv.xlsx";
  } else if (templateId === "vietinbank") {
    blob = buildVietinbankSampleXlsxBlob();
    filename = "mau-sao-ke-vietinbank.xlsx";
  } else {
    blob = new Blob(
      [
        `\uFEFF${[
          "transaction_date,kind,amount,merchant,description",
          "2026-11-25,expense,65000,Highlands Coffee,Cafe sang",
          "2026-11-26,expense,185000,Grab,Di chuyen cong tac",
          "2026-11-27,income,15000000,Cong ty ABC,Luong thang 11",
        ].join("\n")}`,
      ],
      { type: "text/csv;charset=utf-8;" }
    );
    filename = "mau-sao-ke-giao-dich.csv";
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function ImportsPage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const isEn = lang === "en";
  const hiddenStorageKey = `pf_hidden_import_batches_${user?.id || "anon"}`;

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

  const [selectedTemplateId, setSelectedTemplateId] = useState(
    STATEMENT_TEMPLATES[0].id
  );
  const selectedTemplate = useMemo(
    () => getStatementTemplate(selectedTemplateId),
    [selectedTemplateId]
  );

  const [selectedFile, setSelectedFile] = useState(null);
  const [parsedTemplateInfo, setParsedTemplateInfo] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [confirmBanner, setConfirmBanner] = useState("");
  const [reviewingBatchId, setReviewingBatchId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [hiddenBatchIds, setHiddenBatchIds] = useState(() => {
    try {
      const raw = localStorage.getItem(hiddenStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [deleteConfirmState, setDeleteConfirmState] = useState(null); // null | { mode: "single", batch } | { mode: "all" }
  const [isClearingHistory, setIsClearingHistory] = useState(false);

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

  const visibleBatches = useMemo(() => {
    if (hiddenBatchIds.length === 0) return batches;
    const hiddenSet = new Set(hiddenBatchIds);
    return batches.filter((b) => !hiddenSet.has(b.id));
  }, [batches, hiddenBatchIds]);

  function persistHiddenBatchIds(nextIds) {
    setHiddenBatchIds(nextIds);
    try {
      localStorage.setItem(hiddenStorageKey, JSON.stringify(nextIds));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }

  async function parseTemplateFile(file, templateId) {
    if (!isBankTemplate(templateId)) {
      setParsedTemplateInfo(null);
      return true;
    }

    const tpl = getStatementTemplate(templateId);
    try {
      const { transactions, summary } =
        templateId === "techcombank"
          ? await parseTechcombankFile(file)
          : templateId === "bidv"
            ? await parseBidvFile(file)
            : templateId === "vietinbank"
              ? await parseVietinbankFile(file)
              : await parseVietcombankFile(file);
      const normalizedFile = buildNormalizedImportFile(
        transactions,
        file.name,
        tpl.filePrefix
      );
      setParsedTemplateInfo({ summary, normalizedFile });
      return true;
    } catch (err) {
      setParsedTemplateInfo(null);
      setSelectedFile(null);
      setUploadError(
        err?.message ||
          (isEn
            ? `Could not parse the statement file using the ${tpl.enShortLabel || tpl.shortLabel} template.`
            : `Không thể phân tích tệp sao kê theo mẫu ${tpl.shortLabel}.`)
      );
      return false;
    }
  }

  async function validateAndSetFile(file, resetInput) {
    setUploadError("");
    setConfirmBanner("");
    setParsedTemplateInfo(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (isBankTemplate(selectedTemplateId)) {
      if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls") && !lower.endsWith(".csv")) {
        setUploadError(
          isEn
            ? `${selectedTemplate.enShortLabel || selectedTemplate.shortLabel} statement template supports .xlsx, .xls, or .csv files.`
            : `Mẫu sao kê ${selectedTemplate.shortLabel} hỗ trợ tệp định dạng .xlsx, .xls hoặc .csv.`
        );
        if (resetInput) resetInput();
        return;
      }
    } else if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
      setUploadError(
        isEn
          ? "Only .csv or .xlsx statement files are supported."
          : "Chỉ hỗ trợ tệp sao kê định dạng .csv hoặc .xlsx."
      );
      if (resetInput) resetInput();
      return;
    }
    if (file.size > MAX_IMPORT_SIZE_BYTES) {
      setUploadError(
        isEn
          ? "File size exceeds the 10MB limit."
          : "Dung lượng tệp vượt quá giới hạn tối đa 10MB."
      );
      if (resetInput) resetInput();
      return;
    }
    setSelectedFile(file);
    const ok = await parseTemplateFile(file, selectedTemplateId);
    if (!ok && resetInput) resetInput();
  }

  function handleTemplateChange(nextTemplateId) {
    setSelectedTemplateId(nextTemplateId);
    setUploadError("");
    setConfirmBanner("");
    setSelectedFile(null);
    setParsedTemplateInfo(null);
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
      setUploadError(
        isEn
          ? "Please select an active wallet to receive the statement."
          : "Vui lòng chọn ví đang hoạt động để nhận sao kê."
      );
      return;
    }
    if (!selectedFile) {
      setUploadError(
        isEn
          ? "Please select a statement file to upload."
          : "Vui lòng chọn tệp sao kê cần tải lên."
      );
      return;
    }

    const fileToUpload = isBankTemplate(selectedTemplateId)
      ? parsedTemplateInfo?.normalizedFile
      : selectedFile;

    if (!fileToUpload) {
      setUploadError(
        isEn
          ? "Could not normalize data from the selected file. Please choose the file again."
          : "Chưa thể chuẩn hóa dữ liệu từ tệp sao kê đã chọn. Vui lòng chọn lại tệp."
      );
      return;
    }

    previewMutation.mutate(
      { accountId: effectiveUploadAccountId, file: fileToUpload },
      {
        onSuccess: (preview) => {
          setSelectedFile(null);
          setParsedTemplateInfo(null);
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

  async function handleConfirmDeleteHistory() {
    if (!deleteConfirmState) return;
    setUploadError("");

    if (deleteConfirmState.mode === "single") {
      const target = deleteConfirmState.batch;
      if (target.status !== "confirmed") {
        setCancellingId(target.id);
        cancelMutation.mutate(target.id, {
          onSuccess: () => setDeleteConfirmState(null),
          onError: (err) => setUploadError(importErrorMessage(err)),
          onSettled: () => setCancellingId(null),
        });
      } else {
        const nextHidden = Array.from(new Set([...hiddenBatchIds, target.id]));
        persistHiddenBatchIds(nextHidden);
        setDeleteConfirmState(null);
      }
      return;
    }

    if (deleteConfirmState.mode === "all") {
      setIsClearingHistory(true);
      const nextHidden = new Set(hiddenBatchIds);
      try {
        for (let i = 0; i < visibleBatches.length; i += 1) {
          const b = visibleBatches[i];
          if (b.status !== "confirmed") {
            await cancelMutation.mutateAsync(b.id);
          } else {
            nextHidden.add(b.id);
          }
        }
        persistHiddenBatchIds(Array.from(nextHidden));
        setDeleteConfirmState(null);
      } catch (err) {
        setUploadError(importErrorMessage(err));
      } finally {
        setIsClearingHistory(false);
      }
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title={t("imports.title")}
        subtitle={t("imports.subtitle")}
        actions={
          <Button
            variant="secondary"
            onClick={() => downloadSampleFile(selectedTemplateId)}
          >
            <Download className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {selectedTemplateId === "vietcombank"
                ? isEn
                  ? "Download Vietcombank XLSX sample"
                  : "Tải mẫu XLSX Vietcombank"
                : selectedTemplateId === "techcombank"
                  ? isEn
                    ? "Download Techcombank XLSX sample"
                    : "Tải mẫu XLSX Techcombank"
                  : selectedTemplateId === "bidv"
                    ? isEn
                      ? "Download BIDV XLSX sample"
                      : "Tải mẫu XLSX BIDV"
                    : selectedTemplateId === "vietinbank"
                      ? isEn
                        ? "Download VietinBank XLSX sample"
                        : "Tải mẫu XLSX VietinBank"
                      : isEn
                        ? "Download CSV sample"
                        : "Tải tệp CSV mẫu"}
            </span>
          </Button>
        }
      />

      {/* 4-step Guided Import Safety Bar */}
      <ol
        aria-label={isEn ? "Statement import steps" : "Quy trình nhập sao kê an toàn"}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {[
          {
            step: "01",
            title: isEn ? "Select template & file" : "Chọn mẫu & tải tệp",
            desc: isEn ? "VCB, TCB, BIDV, VTB or CSV" : "VCB, TCB, BIDV, VTB hoặc CSV",
          },
          {
            step: "02",
            title: isEn ? "Local browser sanitize" : "Lọc tại trình duyệt",
            desc: isEn ? "Strips account & ID headers" : "Loại bỏ số TK & CCCD tại chỗ",
          },
          {
            step: "03",
            title: isEn ? "Review & categorize" : "Rà soát & gắn danh mục",
            desc: isEn ? "Check duplicates & edit rows" : "Kiểm tra trùng & chọn danh mục",
          },
          {
            step: "04",
            title: isEn ? "Confirm to ledger" : "Xác nhận ghi sổ",
            desc: isEn ? "Updates wallets & budgets" : "Cập nhật ví & ngân sách tức thì",
          },
        ].map((item) => (
          <li
            key={item.step}
            className="flex items-start gap-3 rounded-[14px] border border-border bg-surface-1 px-4 py-3 shadow-2xs"
          >
            <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft font-mono text-[11px] font-bold text-brand-700">
              {item.step}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink-primary">{item.title}</p>
              <p className="mt-0.5 truncate text-[11px] text-ink-muted">{item.desc}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Vùng tải tệp sao kê */}
      <Card as="form" onSubmit={handlePreviewSubmit} tint="default" padding="md">
        <FormError message={uploadError} />

        {confirmBanner && (
          <p className="mb-4 rounded-[12px] border border-income-border bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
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
                "relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[14px] border-2 border-dashed px-6 py-8 text-center transition-colors duration-200",
                isDragging
                  ? "border-brand bg-brand-soft"
                  : "border-border-strong/70 bg-surface-2 hover:border-brand/60 hover:bg-brand-50/60",
              ].join(" ")}
            >
              <span
                className="mb-3 flex size-14 items-center justify-center rounded-[14px] border border-brand-border bg-surface-1 text-brand shadow-2xs"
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
                    {(selectedFile.size / 1024).toFixed(1)} KB ·{" "}
                    {isEn ? "Click to choose another file" : "Bấm để chọn tệp khác"}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-ink-primary">
                    {isEn
                      ? "Drag & drop statement file here or click to browse"
                      : "Kéo thả tệp sao kê vào đây hoặc bấm để chọn"}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {isEn
                      ? selectedTemplate.enHint || selectedTemplate.hint
                      : selectedTemplate.hint}
                  </p>
                </>
              )}

              <input
                id="imp-file"
                type="file"
                accept={selectedTemplate.accept}
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {parsedTemplateInfo && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-income-border bg-income-bg/75 px-4 py-2.5 text-xs text-ink-primary">
                <span className="font-medium text-income">
                  {isEn
                    ? `Parsed ${parsedTemplateInfo.summary.totalRows} valid transactions from ${selectedTemplate.enShortLabel || selectedTemplate.shortLabel} statement`
                    : `Đã lọc ${parsedTemplateInfo.summary.totalRows} giao dịch hợp lệ từ sao kê ${selectedTemplate.shortLabel}`}
                </span>
                <span className="tabular-nums text-ink-secondary">
                  {parsedTemplateInfo.summary.incomeCount}{" "}
                  {isEn ? "income" : "thu nhập"} ·{" "}
                  {parsedTemplateInfo.summary.expenseCount}{" "}
                  {isEn ? "expense" : "chi tiêu"}
                  {parsedTemplateInfo.summary.skippedRows > 0
                    ? isEn
                      ? ` · Skipped ${parsedTemplateInfo.summary.skippedRows} empty/other rows`
                      : ` · Bỏ qua ${parsedTemplateInfo.summary.skippedRows} dòng trống/khác`
                    : ""}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 lg:col-span-5">
            <Select
              id="imp-template"
              label={isEn ? "Statement template *" : "Mẫu sao kê *"}
              className="bg-shell"
              value={selectedTemplateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
            >
              {STATEMENT_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {isEn ? tpl.enName || tpl.name : tpl.name}
                </option>
              ))}
            </Select>

            <Select
              id="imp-account"
              label={isEn ? "Destination wallet *" : "Ví nhận sao kê *"}
              className="bg-shell"
              value={effectiveUploadAccountId}
              disabled={loadingAccounts || activeAccounts.length === 0}
              onChange={(e) => setSelectedAccountId(e.target.value)}
            >
              {activeAccounts.length === 0 ? (
                <option value="">
                  {isEn
                    ? "No active wallets — Create one first"
                    : "Chưa có ví hoạt động — Hãy tạo ví trước"}
                </option>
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
              {isEn ? "Analyze & Preview Batch" : "Phân tích & Xem trước lô"}
            </Button>

            <p className="text-xs text-ink-muted">
              {isEn
                ? "Pending staged batches expire 24 hours after upload."
                : "Các lô nháp chờ duyệt có hiệu lực trong vòng 24 giờ kể từ lúc tải lên."}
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
                label={isEn ? "Filter history by wallet" : "Lọc lịch sử theo ví"}
                size="sm"
                className="bg-shell"
                value={filters.account_id}
                onChange={(e) =>
                  setFilters({ account_id: e.target.value, page: "1" })
                }
              >
                <option value="">{isEn ? "All wallets" : "Tất cả ví"}</option>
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
                <span>{isEn ? "Clear filter" : "Xóa lọc"}</span>
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hiddenBatchIds.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => persistHiddenBatchIds([])}
              >
                <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {isEn
                    ? `Restore (${hiddenBatchIds.length})`
                    : `Hiện lại (${hiddenBatchIds.length})`}
                </span>
              </Button>
            )}

            {visibleBatches.length > 0 && (
              <Button
                variant="danger-subtle"
                size="sm"
                onClick={() => setDeleteConfirmState({ mode: "all" })}
              >
                <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{isEn ? "Clear import history" : "Xóa lịch sử sao kê"}</span>
              </Button>
            )}
          </div>
        </div>

        {isLoading && (
          <Spinner label={isEn ? "Loading import batches…" : "Đang tải lịch sử lô sao kê…"} />
        )}

        {isError && (
          <ErrorState
            message={importErrorMessage(error)}
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && visibleBatches.length === 0 && (
          <EmptyState
            text={isEn ? "No import batches yet." : "Chưa có đợt nhập sao kê nào."}
          />
        )}

        {!isLoading && !isError && visibleBatches.length > 0 && (
          <div className="space-y-4">
            {visibleBatches.map((b) => {
              const acc = accountMap[b.account_id];
              const st = STATUS_BADGE[b.status] ?? {
                label: b.status,
                enLabel: b.status,
                variant: "neutral",
                icon: Clock,
              };
              const StatusIcon = st.icon;

              return (
                <Card key={b.id} tint="default" padding="md" className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-[12px] border border-brand-border bg-brand-soft text-brand"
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
                            {isEn ? st.enLabel : st.label}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-ink-muted tabular-nums">
                          {acc?.name ?? b.account_id} · {isEn ? "Created at" : "Tạo lúc"}{" "}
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
                        {b.status === "staged"
                          ? isEn
                            ? "Review & Confirm"
                            : "Duyệt & Ghi sổ"
                          : isEn
                            ? "View details"
                            : "Xem chi tiết"}
                      </Button>

                      <RowActionsMenu
                        ariaLabel={
                          isEn ? `Actions for ${b.file_name}` : `Thao tác cho ${b.file_name}`
                        }
                        items={[
                          b.status !== "confirmed"
                            ? {
                                key: "cancel",
                                label:
                                  b.status === "staged"
                                    ? isEn
                                      ? "Cancel draft"
                                      : "Hủy lô nháp"
                                    : isEn
                                      ? "Delete batch"
                                      : "Xóa lô",
                                icon: Trash2,
                                danger: true,
                                disabled: cancellingId === b.id,
                                onClick: () => handleQuickCancel(b.id),
                              }
                            : {
                                key: "delete-history",
                                label: isEn ? "Remove from history" : "Ẩn khỏi lịch sử",
                                icon: Trash2,
                                danger: true,
                                onClick: () =>
                                  setDeleteConfirmState({ mode: "single", batch: b }),
                              },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Chỉ hiển thị thanh 4 bước khi lô chưa hoàn tất; lô đã ghi sổ hiển thị tóm tắt gọn */}
                  {b.status === "confirmed" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-soft pt-3 text-xs text-ink-secondary tabular-nums">
                      <span>
                        {isEn
                          ? `Recorded ${b.imported_rows} of ${b.total_rows} rows into ledger`
                          : `Đã ghi sổ ${b.imported_rows}/${b.total_rows} dòng vào sổ giao dịch`}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {b.duplicate_rows > 0 && (
                          <span className="border border-warning-border bg-warning-bg px-2 py-0.5 font-medium text-warning">
                            {isEn ? "Duplicate" : "Trùng"} {b.duplicate_rows}
                          </span>
                        )}
                        {b.invalid_rows > 0 && (
                          <span className="border border-danger-border bg-danger-bg px-2 py-0.5 font-medium text-danger">
                            {isEn ? "Invalid" : "Lỗi"} {b.invalid_rows}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-border-soft bg-surface-subtle px-4 py-3.5">
                      <BatchStepper status={b.status} isEn={isEn} />

                      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="rounded-[10px] border border-border-soft bg-shell px-2.5 py-1 font-medium text-ink-primary">
                          {isEn ? "Total" : "Tổng"} {b.total_rows}
                        </span>
                        <span className="rounded-[10px] border border-income-border bg-income-bg px-2.5 py-1 font-semibold text-income">
                          {isEn ? "Valid" : "Hợp lệ"} {b.valid_rows}
                        </span>
                        {b.duplicate_rows > 0 && (
                          <span className="rounded-[10px] border border-warning-border bg-warning-bg px-2.5 py-1 font-medium text-warning">
                            {isEn ? "Duplicate" : "Trùng"} {b.duplicate_rows}
                          </span>
                        )}
                        {b.invalid_rows > 0 && (
                          <span className="rounded-[10px] border border-danger-border bg-danger-bg px-2.5 py-1 font-medium text-danger">
                            {isEn ? "Invalid" : "Lỗi"} {b.invalid_rows}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}

            {(page > 1 || batches.length === PAGE_SIZE) && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-ink-secondary">
                <span className="tabular-nums">
                  {isEn
                    ? `Page ${page} · Showing ${batches.length} statement batches`
                    : `Trang ${page} · Hiển thị ${batches.length} lô sao kê`}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setFilters({ page: String(page - 1) })}
                  >
                    <ChevronLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>{isEn ? "Previous" : "Trước"}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={batches.length < PAGE_SIZE}
                    onClick={() => setFilters({ page: String(page + 1) })}
                  >
                    <span>{isEn ? "Next" : "Sau"}</span>
                    <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {deleteConfirmState && (
        <Modal
          title={
            deleteConfirmState.mode === "all"
              ? isEn
                ? "Clear statement history"
                : "Xóa lịch sử sao kê"
              : isEn
                ? "Remove statement history item"
                : "Xóa mục lịch sử sao kê"
          }
          titleId="delete-import-history-title"
          size="sm"
          onClose={() => setDeleteConfirmState(null)}
          disableClose={isClearingHistory || cancelMutation.isPending}
        >
          <p className="text-sm leading-relaxed text-ink-secondary">
            {deleteConfirmState.mode === "all"
              ? isEn
                ? "Unrecorded draft batches will be permanently deleted. Recorded batches will be hidden from history (all recorded transactions remain intact in your ledger)."
                : "Các lô chưa ghi sổ sẽ bị xóa vĩnh viễn. Các lô đã ghi sổ sẽ được ẩn khỏi danh sách lịch sử (toàn bộ giao dịch đã ghi vào sổ cái vẫn được giữ nguyên)."
              : isEn
                ? `Remove "${deleteConfirmState.batch.file_name}" from your statement history? All transactions already recorded from this file will remain intact.`
                : `Bạn có muốn xóa "${deleteConfirmState.batch.file_name}" khỏi danh sách lịch sử sao kê? Toàn bộ giao dịch đã ghi sổ từ tệp này vẫn được giữ nguyên.`}
          </p>

          <div className="mt-5 flex justify-end gap-2.5 border-t border-border-soft pt-4">
            <Button
              variant="secondary"
              onClick={() => setDeleteConfirmState(null)}
              disabled={isClearingHistory || cancelMutation.isPending}
            >
              {isEn ? "Cancel" : "Hủy"}
            </Button>
            <Button
              variant="danger"
              loading={isClearingHistory || cancelMutation.isPending}
              onClick={handleConfirmDeleteHistory}
            >
              {isEn ? "Clear history" : "Xóa lịch sử"}
            </Button>
          </div>
        </Modal>
      )}

      {reviewingBatchId && (
        <ImportBatchReviewModal
          batchId={reviewingBatchId}
          accountMap={accountMap}
          onClose={() => setReviewingBatchId(null)}
          onConfirmed={(res) => {
            setConfirmBanner(
              isEn
                ? `Successfully recorded ${res.imported_rows} transactions to your ledger!`
                : `Đã ghi sổ thành công ${res.imported_rows} giao dịch vào sổ cái!`
            );
          }}
        />
      )}
    </PageContainer>
  );
}
