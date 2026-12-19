import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  Button,
  Card,
  FormError,
  Input,
  Modal,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  formatAuditActionLabel,
  formatEntityTypeLabel,
} from "@/shared/lib/auditLabels";
import { formatDateTime } from "@/shared/lib/formatDate";
import { getAdminErrorMessage } from "../errorMessages";
import { useAdminAuditLogs } from "../hooks";

const PAGE_LIMIT = 50;

function toIsoStartOrEnd(localDateTime, isEnd = false) {
  if (!localDateTime) return undefined;
  const d = new Date(localDateTime);
  if (Number.isNaN(d.getTime())) return undefined;
  if (isEnd && localDateTime.length === 16) {
    d.setSeconds(59, 999);
  }
  return d.toISOString();
}

export default function AdminAuditLogsTab({ onForbidden }) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [formState, setFormState] = useState({
    action: "",
    entityType: "",
    q: "",
    fromDt: "",
    toDt: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({});
  const [dateError, setDateError] = useState(null);
  const [offset, setOffset] = useState(0);
  const [selectedLog, setSelectedLog] = useState(null);

  const logsQuery = useAdminAuditLogs({
    ...appliedFilters,
    offset,
    limit: PAGE_LIMIT,
  });

  if (logsQuery.error?.status === 403 && onForbidden) {
    onForbidden();
  }

  const items = logsQuery.data?.items ?? [];
  const total = logsQuery.data?.total ?? 0;
  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + PAGE_LIMIT, total);
  const hasPrev = offset > 0;
  const hasNext = offset + PAGE_LIMIT < total;

  function handleApply(e) {
    e.preventDefault();
    setDateError(null);

    if (formState.fromDt && formState.toDt && formState.fromDt > formState.toDt) {
      setDateError(
        isEn
          ? "Start date/time must be earlier than or equal to end date/time."
          : "Thời điểm bắt đầu phải nhỏ hơn hoặc bằng thời điểm kết thúc."
      );
      return;
    }

    setAppliedFilters({
      action: formState.action.trim() || undefined,
      entityType: formState.entityType.trim() || undefined,
      q: formState.q.trim() || undefined,
      fromDt: toIsoStartOrEnd(formState.fromDt, false),
      toDt: toIsoStartOrEnd(formState.toDt, true),
    });
    setOffset(0);
  }

  function handleReset() {
    setFormState({ action: "", entityType: "", q: "", fromDt: "", toDt: "" });
    setDateError(null);
    setAppliedFilters({});
    setOffset(0);
  }

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <form onSubmit={handleApply} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              label={isEn ? "Keyword" : "Từ khóa"}
              placeholder={isEn ? "Email, action, entity..." : "Email, hành động..."}
              value={formState.q}
              onChange={(e) => setFormState((s) => ({ ...s, q: e.target.value }))}
              containerClassName="mb-0"
            />
            <Input
              label={isEn ? "Action" : "Hành động"}
              placeholder={isEn ? "Filter by action…" : "Lọc theo hành động…"}
              value={formState.action}
              onChange={(e) =>
                setFormState((s) => ({ ...s, action: e.target.value }))
              }
              containerClassName="mb-0"
            />
            <Input
              label={isEn ? "Entity type" : "Loại đối tượng"}
              placeholder={isEn ? "User, category…" : "Người dùng, danh mục…"}
              value={formState.entityType}
              onChange={(e) =>
                setFormState((s) => ({ ...s, entityType: e.target.value }))
              }
              containerClassName="mb-0"
            />
            <Input
              type="datetime-local"
              label={isEn ? "From" : "Từ thời điểm"}
              value={formState.fromDt}
              onChange={(e) =>
                setFormState((s) => ({ ...s, fromDt: e.target.value }))
              }
              containerClassName="mb-0"
            />
            <Input
              type="datetime-local"
              label={isEn ? "To" : "Đến thời điểm"}
              value={formState.toDt}
              onChange={(e) =>
                setFormState((s) => ({ ...s, toDt: e.target.value }))
              }
              containerClassName="mb-0"
            />
          </div>

          <FormError message={dateError} />

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={handleReset}>
              {isEn ? "Reset" : "Đặt lại"}
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Search className="size-3.5" aria-hidden="true" />
              <span>{isEn ? "Filter logs" : "Lọc nhật ký"}</span>
            </Button>
          </div>
        </form>
      </Card>

      <Card padding="none" className="overflow-hidden">
        {logsQuery.isLoading ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 w-full rounded-[10px] skeleton-shimmer" />
            ))}
          </div>
        ) : logsQuery.isError ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-danger">
              {getAdminErrorMessage(logsQuery.error, isEn)}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => logsQuery.refetch()}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>{isEn ? "Retry" : "Thử lại"}</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            {isEn ? "No audit logs found." : "Không có bản ghi nhật ký nào."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead>
                <tr className="border-b border-border-soft bg-surface/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-5 py-3.5">{isEn ? "Time" : "Thời gian"}</th>
                  <th className="px-4 py-3.5">{isEn ? "Actor" : "Người thực hiện"}</th>
                  <th className="px-4 py-3.5">{isEn ? "Action" : "Hành động"}</th>
                  <th className="px-4 py-3.5">{isEn ? "Entity" : "Đối tượng"}</th>
                  <th className="px-4 py-3.5">IP</th>
                  <th className="px-5 py-3.5 text-right">
                    {isEn ? "Details" : "Chi tiết"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {items.map((log) => (
                  <tr key={log.id} className="transition-colors hover:bg-surface/60">
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-muted tabular-nums">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="truncate text-xs font-medium text-ink-primary">
                        {log.actor_email || log.actor_username || (isEn ? "System" : "Hệ thống")}
                      </p>
                      {log.actor_username && log.actor_email && (
                        <p className="truncate text-[11px] text-ink-muted">
                          @{log.actor_username}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        title={log.action}
                        className="text-[13px] font-medium text-ink-primary"
                      >
                        {formatAuditActionLabel(log.action, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-ink-secondary">
                      <span title={log.entity_type} className="font-medium">
                        {formatEntityTypeLabel(log.entity_type, lang)}
                      </span>
                      {log.entity_id && (
                        <span className="ml-1.5 font-mono text-xs text-ink-muted">
                          #{String(log.entity_id).slice(0, 8)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted">
                      {log.ip_address || "—"}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {log.changes ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedLog(log)}
                        >
                          <Code2 className="size-3.5" aria-hidden="true" />
                          <span>JSON</span>
                        </Button>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft px-5 py-3 text-xs text-ink-muted tabular-nums">
            <span>
              {isEn
                ? `Showing ${pageStart}–${pageEnd} of ${total} logs`
                : `Hiển thị ${pageStart}–${pageEnd} / ${total} bản ghi`}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!hasPrev}
                onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                <span>{isEn ? "Prev" : "Trước"}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!hasNext}
                onClick={() => setOffset(offset + PAGE_LIMIT)}
              >
                <span>{isEn ? "Next" : "Sau"}</span>
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {selectedLog && (
        <Modal
          title={formatAuditActionLabel(selectedLog.action, lang)}
          subtitle={`${formatEntityTypeLabel(selectedLog.entity_type, lang)}${selectedLog.entity_id ? ` · #${selectedLog.entity_id}` : ""} · ${formatDateTime(selectedLog.created_at)}`}
          titleId="admin-audit-log-json-title"
          size="md"
          onClose={() => setSelectedLog(null)}
        >
          <div className="space-y-4">
            <p className="font-mono text-xs text-ink-muted">
              {selectedLog.action}
            </p>
            <pre className="max-h-[55vh] overflow-auto rounded-[12px] border border-border-soft bg-surface-2 p-4 font-mono text-xs leading-relaxed text-ink-primary">
              {JSON.stringify(selectedLog.changes, null, 2)}
            </pre>
            <div className="flex justify-end">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedLog(null)}
              >
                {isEn ? "Close" : "Đóng"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
