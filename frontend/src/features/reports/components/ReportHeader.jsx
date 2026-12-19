import { useState } from "react";
import { Bookmark, Download, Plus, Trash2 } from "lucide-react";
import { Button, PageHeader } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

const PRESETS = [
  { id: "this_month", vi: "Tháng này", en: "This month" },
  { id: "last_month", vi: "Tháng trước", en: "Last month" },
  { id: "last_90d", vi: "3 tháng gần nhất", en: "Last 3 months" },
  { id: "ytd", vi: "Năm nay", en: "Year to date" },
  { id: "last_12m", vi: "12 tháng", en: "12 months" },
];

export default function ReportHeader({
  preset,
  fromDate,
  toDate,
  onSelectPreset,
  onDateChange,
  currencyMode,
  availableCurrencies = [],
  baseCurrency = "VND",
  onCurrencyChange,
  onExportCsv,
  canExport,
  savedViews = [],
  onSaveView,
  onApplyView,
  onDeleteView,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [viewsOpen, setViewsOpen] = useState(false);
  const [viewName, setViewName] = useState("");

  function handleSaveSubmit(e) {
    e.preventDefault();
    if (!viewName.trim()) return;
    onSaveView(viewName.trim());
    setViewName("");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={isEn ? "Reports & Analytics" : "Báo cáo & Phân tích"}
        subtitle={
          isEn
            ? "Explore cash flow, spending composition, and income trends from your real ledger."
            : "Phân tích dòng tiền, cơ cấu chi tiêu và xu hướng thu nhập từ sổ cái thực tế của bạn."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Saved Views Popover */}
            <div className="relative">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setViewsOpen((v) => !v)}
                aria-expanded={viewsOpen}
              >
                <Bookmark className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>
                  {isEn ? "Saved views" : "Góc nhìn đã lưu"}
                  {savedViews.length > 0 ? ` (${savedViews.length})` : ""}
                </span>
              </Button>

              {viewsOpen && (
                <div className="animate-modal-enter absolute right-0 z-30 mt-2 w-72 rounded-[14px] border border-border bg-surface-1 p-3 shadow-[var(--shadow-popover)]">
                  <p className="text-xs font-semibold text-ink-primary">
                    {isEn ? "Saved report filters" : "Bộ lọc báo cáo đã lưu"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {isEn
                      ? "Stored locally on this browser. Data always reloads live."
                      : "Lưu cục bộ trên trình duyệt. Dữ liệu luôn tải mới từ hệ thống."}
                  </p>

                  <form onSubmit={handleSaveSubmit} className="mt-2.5 flex gap-1.5">
                    <input
                      type="text"
                      value={viewName}
                      onChange={(e) => setViewName(e.target.value)}
                      placeholder={isEn ? "Name current view…" : "Đặt tên bộ lọc hiện tại…"}
                      className="h-8 min-w-0 flex-1 rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs text-ink-primary placeholder:text-ink-muted focus:border-border-focus focus:bg-surface-1 focus:outline-none"
                    />
                    <Button type="submit" size="sm" disabled={!viewName.trim()}>
                      <Plus className="size-3.5" />
                    </Button>
                  </form>

                  {savedViews.length > 0 ? (
                    <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto border-t border-border-soft pt-2.5">
                      {savedViews.map((v) => (
                        <li
                          key={v.id}
                          className="flex items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-xs hover:bg-surface-hover"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onApplyView(v);
                              setViewsOpen(false);
                            }}
                            className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium text-ink-primary"
                          >
                            {v.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteView(v.id)}
                            aria-label={isEn ? `Delete ${v.name}` : `Xóa ${v.name}`}
                            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-ink-muted hover:bg-danger-bg hover:text-danger"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 border-t border-border-soft pt-2.5 text-center text-[11px] text-ink-muted">
                      {isEn ? "No saved views yet." : "Chưa có bộ lọc nào được lưu."}
                    </p>
                  )}
                </div>
              )}
            </div>

            <Button
              variant="secondary"
              size="sm"
              disabled={!canExport}
              onClick={onExportCsv}
            >
              <Download className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
              <span>{isEn ? "Export CSV" : "Xuất CSV"}</span>
            </Button>
          </div>
        }
      />

      {/* Date Range Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-surface-1 px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => {
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p.id)}
                className={[
                  "cursor-pointer rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-colors",
                  active
                    ? "border-brand-border bg-brand-soft text-brand-700"
                    : "border-transparent bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
                ].join(" ")}
              >
                {isEn ? p.en : p.vi}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {availableCurrencies.length > 0 && onCurrencyChange && (
            <div className="flex items-center gap-1.5">
              <label className="sr-only" htmlFor="rep-currency">
                {isEn ? "Report currency" : "Tiền tệ báo cáo"}
              </label>
              <select
                id="rep-currency"
                value={currencyMode || baseCurrency}
                onChange={(e) => onCurrencyChange(e.target.value)}
                className="h-8 rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs font-semibold text-ink-primary focus:border-border-focus focus:bg-surface-1 focus:outline-none"
              >
                {availableCurrencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
                {availableCurrencies.length > 1 && (
                  <option value="ALL_CONVERTED">
                    {isEn
                      ? `All (FX → ${baseCurrency})`
                      : `Tất cả (quy đổi ${baseCurrency})`}
                  </option>
                )}
              </select>
            </div>
          )}

          <label className="sr-only" htmlFor="rep-from">
            {isEn ? "From date" : "Từ ngày"}
          </label>
          <input
            id="rep-from"
            type="date"
            max={toDate || undefined}
            value={fromDate}
            onChange={(e) => {
              const nextFrom = e.target.value;
              onDateChange("from_date", nextFrom);
              if (nextFrom && toDate && nextFrom > toDate) {
                onDateChange("to_date", nextFrom);
              }
            }}
            className="h-8 rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs text-ink-primary tabular-nums focus:border-border-focus focus:bg-surface-1 focus:outline-none"
          />
          <span className="text-ink-muted">→</span>
          <label className="sr-only" htmlFor="rep-to">
            {isEn ? "To date" : "Đến ngày"}
          </label>
          <input
            id="rep-to"
            type="date"
            min={fromDate || undefined}
            value={toDate}
            onChange={(e) => {
              const nextTo = e.target.value;
              onDateChange("to_date", nextTo);
              if (nextTo && fromDate && nextTo < fromDate) {
                onDateChange("from_date", nextTo);
              }
            }}
            className="h-8 rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs text-ink-primary tabular-nums focus:border-border-focus focus:bg-surface-1 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
