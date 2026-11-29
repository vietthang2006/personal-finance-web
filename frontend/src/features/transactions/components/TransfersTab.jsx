import { useMemo, useState } from "react";
import { Button, EmptyState, ErrorState, Select, Spinner } from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { TRANSFER_PURPOSE_MAP } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import { useTransfers } from "../hooks";
import TransferDetailModal from "./TransferDetailModal";
import TransferFormModal from "./TransferFormModal";

const PAGE_SIZE = 20;

export default function TransfersTab({ accounts = [] }) {
  const [filters, setFilters] = useState({
    from_account_id: "",
    to_account_id: "",
    from_date: "",
    to_date: "",
  });
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [viewingTransferId, setViewingTransferId] = useState(null);

  const hasActiveFilter = Boolean(
    filters.from_account_id ||
      filters.to_account_id ||
      filters.from_date ||
      filters.to_date
  );

  const queryParams = useMemo(
    () => ({
      from_account_id: filters.from_account_id || undefined,
      to_account_id: filters.to_account_id || undefined,
      from_date: filters.from_date || undefined,
      to_date: filters.to_date || undefined,
      offset: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    }),
    [filters, page]
  );

  const { data: transfers = [], isLoading, isError, error, refetch } = useTransfers(
    queryParams
  );

  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  function updateFilter(patch) {
    setPage(1);
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-surface p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-40">
            <Select
              id="f-tr-from"
              label="Từ ví"
              size="sm"
              value={filters.from_account_id}
              onChange={(e) => updateFilter({ from_account_id: e.target.value })}
            >
              <option value="">Tất cả</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="min-w-40">
            <Select
              id="f-tr-to"
              label="Đến ví"
              size="sm"
              value={filters.to_account_id}
              onChange={(e) => updateFilter({ to_account_id: e.target.value })}
            >
              <option value="">Tất cả</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="f-tr-start"
              className="text-xs font-medium text-ink-secondary"
            >
              Từ ngày
            </label>
            <input
              id="f-tr-start"
              type="date"
              value={filters.from_date}
              onChange={(e) => updateFilter({ from_date: e.target.value })}
              className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary transition-colors hover:border-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="f-tr-end"
              className="text-xs font-medium text-ink-secondary"
            >
              Đến ngày
            </label>
            <input
              id="f-tr-end"
              type="date"
              value={filters.to_date}
              onChange={(e) => updateFilter({ to_date: e.target.value })}
              className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary transition-colors hover:border-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>

          {hasActiveFilter && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPage(1);
                setFilters({
                  from_account_id: "",
                  to_account_id: "",
                  from_date: "",
                  to_date: "",
                });
              }}
            >
              Xóa lọc
            </Button>
          )}
        </div>

        <Button onClick={() => setShowCreate(true)}>+ Chuyển tiền giữa ví</Button>
      </div>

      {isLoading && <Spinner label="Đang tải lịch sử chuyển khoản..." />}

      {isError && (
        <ErrorState message={transactionErrorMessage(error)} onRetry={() => refetch()} />
      )}

      {!isLoading && !isError && transfers.length === 0 && (
        <EmptyState
          text={
            page > 1
              ? "Không còn bản ghi ở trang này."
              : "Chưa có giao dịch chuyển khoản nào."
          }
          action={
            page > 1 ? (
              <Button variant="secondary" onClick={() => setPage((p) => p - 1)}>
                Quay lại trang trước
              </Button>
            ) : (
              <Button onClick={() => setShowCreate(true)}>
                Tạo chuyển khoản đầu tiên
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && transfers.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Ngày</th>
                  <th className="px-4 py-3">Từ ví → Đến ví</th>
                  <th className="px-4 py-3 text-right">Số tiền gửi</th>
                  <th className="px-4 py-3 text-right">Số tiền nhận</th>
                  <th className="px-4 py-3 text-right">Tỷ giá</th>
                  <th className="px-4 py-3">Mục đích & Ghi chú</th>
                  <th className="px-4 py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transfers.map((tr) => {
                  const fromAcc = accountMap[tr.from_account_id];
                  const toAcc = accountMap[tr.to_account_id];
                  return (
                    <tr
                      key={tr.id}
                      className="transition-colors hover:bg-surface-hover/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-ink-secondary tabular-nums">
                        {formatDate(tr.transaction_date)}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink-primary">
                        {fromAcc?.name ?? tr.from_account_id} →{" "}
                        {toAcc?.name ?? tr.to_account_id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-expense tabular-nums">
                        -{formatMoney(tr.amount, fromAcc?.currency_code ?? "VND")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-income tabular-nums">
                        +{formatMoney(tr.to_amount, toAcc?.currency_code ?? "VND")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-ink-muted tabular-nums">
                        {Number(tr.exchange_rate)}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        <span className="inline-block rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-medium text-ink-primary">
                          {TRANSFER_PURPOSE_MAP[tr.purpose] ?? tr.purpose}
                        </span>
                        {tr.description && (
                          <p className="mt-1 text-ink-secondary">{tr.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setViewingTransferId(tr.id)}
                        >
                          Xem
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {(page > 1 || transfers.length === PAGE_SIZE) && (
            <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-ink-secondary">
              <span>
                Trang {page} • Hiển thị {transfers.length} bản ghi
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Trang trước
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={transfers.length < PAGE_SIZE}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Trang sau
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {showCreate && (
        <TransferFormModal accounts={accounts} onClose={() => setShowCreate(false)} />
      )}

      {viewingTransferId && (
        <TransferDetailModal
          transferId={viewingTransferId}
          accountMap={accountMap}
          onClose={() => setViewingTransferId(null)}
        />
      )}
    </div>
  );
}
