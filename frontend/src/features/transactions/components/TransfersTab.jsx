import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  X,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Select,
  Spinner,
} from "@/shared/components";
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
      <Card tint="default" padding="sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-40">
              <Select
                id="f-tr-from"
                label="Từ ví"
                size="sm"
                className="bg-shell"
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
                className="bg-shell"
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
                className="h-9 rounded-full border border-border-strong/70 bg-shell px-3.5 text-xs text-ink-primary transition-colors hover:border-brand-200 focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15"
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
                className="h-9 rounded-full border border-border-strong/70 bg-shell px-3.5 text-xs text-ink-primary transition-colors hover:border-brand-200 focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15"
              />
            </div>

            {hasActiveFilter && (
              <Button
                variant="ghost"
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
                <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Xóa lọc</span>
              </Button>
            )}
          </div>

          <Button onClick={() => setShowCreate(true)}>
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            <span>Chuyển tiền giữa ví</span>
          </Button>
        </div>
      </Card>

      {isLoading && <Spinner label="Đang tải lịch sử chuyển khoản…" />}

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
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Tạo chuyển khoản đầu tiên</span>
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && transfers.length > 0 && (
        <Card tint="default" padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-surface text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-4 font-medium">Lộ trình chuyển khoản</th>
                  <th className="hidden px-4 py-4 font-medium sm:table-cell">Ngày</th>
                  <th className="px-4 py-4 text-right font-medium">Số tiền gửi</th>
                  <th className="hidden px-4 py-4 text-right font-medium md:table-cell">
                    Số tiền nhận
                  </th>
                  <th className="hidden px-4 py-4 text-right font-medium lg:table-cell">
                    Tỷ giá
                  </th>
                  <th className="px-5 py-4 text-right font-medium">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft/60">
                {transfers.map((tr) => {
                  const fromAcc = accountMap[tr.from_account_id];
                  const toAcc = accountMap[tr.to_account_id];
                  return (
                    <tr
                      key={tr.id}
                      className="transition-colors duration-200 hover:bg-shell"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <Avatar
                            icon={<ArrowLeftRight strokeWidth={1.85} />}
                            tone="transfer"
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-ink-primary">
                              {fromAcc?.name ?? tr.from_account_id} →{" "}
                              {toAcc?.name ?? tr.to_account_id}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                              <Badge variant="transfer">
                                {TRANSFER_PURPOSE_MAP[tr.purpose] ?? tr.purpose}
                              </Badge>
                              {tr.description && (
                                <span className="truncate">{tr.description}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="hidden whitespace-nowrap px-4 py-3.5 text-[13px] text-ink-muted tabular-nums sm:table-cell">
                        {formatDate(tr.transaction_date)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-expense tabular-nums">
                        −{formatMoney(tr.amount, fromAcc?.currency_code ?? "VND")}
                      </td>

                      <td className="hidden whitespace-nowrap px-4 py-3.5 text-right font-semibold text-income tabular-nums md:table-cell">
                        +{formatMoney(tr.to_amount, toAcc?.currency_code ?? "VND")}
                      </td>

                      <td className="hidden whitespace-nowrap px-4 py-3.5 text-right text-xs text-ink-muted tabular-nums lg:table-cell">
                        {Number(tr.exchange_rate)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewingTransferId(tr.id)}
                        >
                          <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Xem</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {(page > 1 || transfers.length === PAGE_SIZE) && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft px-5 py-3.5 text-xs text-ink-secondary">
              <span className="tabular-nums">
                Trang {page} · Hiển thị {transfers.length} bản ghi
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>Trước</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={transfers.length < PAGE_SIZE}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Sau</span>
                  <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </Card>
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
