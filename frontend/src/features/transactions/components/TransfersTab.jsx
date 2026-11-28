import { useMemo, useState } from "react";
import { Button, EmptyState, ErrorState, Select, Spinner } from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { TRANSFER_PURPOSE_MAP } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import { useTransfers } from "../hooks";
import TransferFormModal from "./TransferFormModal";

export default function TransfersTab({ accounts = [] }) {
  const [filters, setFilters] = useState({
    from_account_id: "",
    to_account_id: "",
    from_date: "",
    to_date: "",
  });
  const [showCreate, setShowCreate] = useState(false);

  const queryParams = useMemo(
    () => ({
      from_account_id: filters.from_account_id || undefined,
      to_account_id: filters.to_account_id || undefined,
      from_date: filters.from_date || undefined,
      to_date: filters.to_date || undefined,
    }),
    [filters]
  );

  const { data: transfers = [], isLoading, isError, error, refetch } = useTransfers(
    queryParams
  );

  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts]
  );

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
              onChange={(e) =>
                setFilters((p) => ({ ...p, from_account_id: e.target.value }))
              }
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
              onChange={(e) =>
                setFilters((p) => ({ ...p, to_account_id: e.target.value }))
              }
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
              onChange={(e) => setFilters((p) => ({ ...p, from_date: e.target.value }))}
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
              onChange={(e) => setFilters((p) => ({ ...p, to_date: e.target.value }))}
              className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary transition-colors hover:border-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>
        </div>

        <Button onClick={() => setShowCreate(true)}>+ Chuyển tiền giữa ví</Button>
      </div>

      {isLoading && <Spinner label="Đang tải lịch sử chuyển khoản..." />}

      {isError && (
        <ErrorState message={transactionErrorMessage(error)} onRetry={() => refetch()} />
      )}

      {!isLoading && !isError && transfers.length === 0 && (
        <EmptyState
          text="Chưa có giao dịch chuyển khoản nào."
          action={
            <Button onClick={() => setShowCreate(true)}>Tạo chuyển khoản đầu tiên</Button>
          }
        />
      )}

      {!isLoading && !isError && transfers.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Ngày</th>
                <th className="px-4 py-3">Từ ví → Đến ví</th>
                <th className="px-4 py-3 text-right">Số tiền gửi</th>
                <th className="px-4 py-3 text-right">Số tiền nhận</th>
                <th className="px-4 py-3 text-right">Tỷ giá</th>
                <th className="px-4 py-3">Mục đích & Ghi chú</th>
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <TransferFormModal accounts={accounts} onClose={() => setShowCreate(false)} />
      )}
    </div>
  );
}
