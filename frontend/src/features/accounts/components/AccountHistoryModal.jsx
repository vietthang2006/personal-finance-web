import { useMemo, useState } from "react";
import {
  useCategories,
  useTransactions,
  useTransfers,
} from "@/features/transactions/hooks";
import { TRANSACTION_KIND_MAP } from "@/features/transactions/constants";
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
import { accountErrorMessage } from "../errorMessages";
import { useAccountHistory, useAccounts, useSnapshotAccount } from "../hooks";

export default function AccountHistoryModal({ account, onClose }) {
  const [activeTab, setActiveTab] = useState("transactions"); // "transactions" | "balance"
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [snapshotMsg, setSnapshotMsg] = useState("");
  const [snapshotErr, setSnapshotErr] = useState("");

  const {
    data: history = [],
    isLoading: loadingBalance,
    isError: isBalanceError,
    error: balanceError,
    refetch: refetchBalance,
  } = useAccountHistory(
    account?.id,
    { startDate: startDate || undefined, endDate: endDate || undefined },
    Boolean(account) && activeTab === "balance"
  );

  const txFilters = useMemo(
    () => ({
      account_id: account?.id,
      from_date: startDate || undefined,
      to_date: endDate || undefined,
    }),
    [account?.id, startDate, endDate]
  );

  const outTransferFilters = useMemo(
    () => ({
      from_account_id: account?.id,
      from_date: startDate || undefined,
      to_date: endDate || undefined,
    }),
    [account?.id, startDate, endDate]
  );

  const inTransferFilters = useMemo(
    () => ({
      to_account_id: account?.id,
      from_date: startDate || undefined,
      to_date: endDate || undefined,
    }),
    [account?.id, startDate, endDate]
  );

  const {
    data: transactions = [],
    isLoading: loadingTx,
    isError: isTxError,
    error: txError,
    refetch: refetchTx,
  } = useTransactions(txFilters);

  const {
    data: outTransfers = [],
    isLoading: loadingOut,
    isError: isOutError,
    error: outError,
    refetch: refetchOut,
  } = useTransfers(outTransferFilters);

  const {
    data: inTransfers = [],
    isLoading: loadingIn,
    isError: isInError,
    error: inError,
    refetch: refetchIn,
  } = useTransfers(inTransferFilters);

  const { data: accountsData } = useAccounts({ includeArchived: true });
  const accountMap = useMemo(
    () => Object.fromEntries((accountsData?.accounts ?? []).map((a) => [a.id, a])),
    [accountsData?.accounts]
  );

  const { data: categories = [] } = useCategories({ includeInactive: true });
  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const combinedItems = useMemo(() => {
    const txItems = transactions.map((tx) => {
      const cat = tx.category_id ? categoryMap[tx.category_id] : null;
      const kindInfo = TRANSACTION_KIND_MAP[tx.kind] ?? {
        label: tx.kind,
        badgeClass: "border-border bg-surface-subtle text-ink-secondary",
      };
      return {
        key: `tx-${tx.id}`,
        date: tx.transaction_date,
        createdAt: tx.created_at,
        badgeLabel: kindInfo.label,
        badgeClass: kindInfo.badgeClass,
        subLabel: cat ? `${cat.icon ? `${cat.icon} ` : ""}${cat.name}` : "",
        description: tx.merchant || tx.description || "—",
        isNegative: tx.kind === "expense",
        amount: tx.amount,
      };
    });

    const outItems = outTransfers.map((tr) => {
      const toAcc = accountMap[tr.to_account_id];
      return {
        key: `tr-out-${tr.id}`,
        date: tr.transaction_date,
        createdAt: tr.created_at,
        badgeLabel: "Chuyển đi",
        badgeClass: "border-warning-border bg-warning-soft text-warning",
        subLabel: `Đến: ${toAcc?.name ?? tr.to_account_id}`,
        description: tr.description || "Chuyển tiền giữa hai ví",
        isNegative: true,
        amount: tr.amount,
      };
    });

    const inItems = inTransfers.map((tr) => {
      const fromAcc = accountMap[tr.from_account_id];
      return {
        key: `tr-in-${tr.id}`,
        date: tr.transaction_date,
        createdAt: tr.created_at,
        badgeLabel: "Nhận chuyển",
        badgeClass: "border-brand-border bg-brand-soft text-brand",
        subLabel: `Từ: ${fromAcc?.name ?? tr.from_account_id}`,
        description: tr.description || "Nhận tiền từ ví khác",
        isNegative: false,
        amount: tr.to_amount,
      };
    });

    return [...txItems, ...outItems, ...inItems].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
  }, [transactions, outTransfers, inTransfers, categoryMap, accountMap]);

  const loadingCombined = loadingTx || loadingOut || loadingIn;
  const isCombinedError = isTxError || isOutError || isInError;
  const combinedError = txError || outError || inError;

  const snapshotMutation = useSnapshotAccount();

  if (!account) return null;

  function handleTakeSnapshot() {
    setSnapshotMsg("");
    setSnapshotErr("");
    snapshotMutation.mutate(account.id, {
      onSuccess: (res) => {
        setSnapshotMsg(`Đã lưu snapshot số dư ngày ${formatDate(res.snapshot_date)}.`);
      },
      onError: (err) => setSnapshotErr(accountErrorMessage(err)),
    });
  }

  return (
    <Modal
      title={`Lịch sử — ${account.name}`}
      subtitle={
        <span>
          Số dư hiện tại:{" "}
          <strong className="font-semibold text-ink-primary tabular-nums">
            {formatMoney(account.current_balance, account.currency_code)}
          </strong>
        </span>
      }
      titleId="history-modal-title"
      size="xl"
      onClose={onClose}
    >
      {/* Tabs */}
      <div className="mb-4 flex gap-4 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab("transactions")}
          className={[
            "-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            activeTab === "transactions"
              ? "border-brand text-ink-primary"
              : "border-transparent text-ink-secondary hover:text-ink-primary",
          ].join(" ")}
        >
          Lịch sử giao dịch ({combinedItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("balance")}
          className={[
            "-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            activeTab === "balance"
              ? "border-brand text-ink-primary"
              : "border-transparent text-ink-secondary hover:text-ink-primary",
          ].join(" ")}
        >
          Lịch sử số dư
        </button>
      </div>

      {/* Bộ lọc ngày dùng chung */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-surface-subtle p-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="hist-start"
              className="block text-xs font-medium text-ink-secondary"
            >
              Từ ngày
            </label>
            <input
              id="hist-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>
          <div>
            <label
              htmlFor="hist-end"
              className="block text-xs font-medium text-ink-secondary"
            >
              Đến ngày
            </label>
            <input
              id="hist-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>
          {(startDate || endDate) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setStartDate("");
                setEndDate("");
              }}
            >
              Xóa lọc
            </Button>
          )}
        </div>

        {activeTab === "balance" && (
          <Button
            variant="primary"
            size="sm"
            loading={snapshotMutation.isPending}
            onClick={handleTakeSnapshot}
          >
            Chụp snapshot hôm nay
          </Button>
        )}
      </div>

      {/* Tab 1: Lịch sử giao dịch + chuyển khoản của ví */}
      {activeTab === "transactions" && (
        <>
          {loadingCombined && <Spinner label="Đang tải lịch sử giao dịch..." />}

          {isCombinedError && (
            <ErrorState
              message={accountErrorMessage(combinedError)}
              onRetry={() => {
                refetchTx();
                refetchOut();
                refetchIn();
              }}
            />
          )}

          {!loadingCombined && !isCombinedError && combinedItems.length === 0 && (
            <EmptyState text="Ví này chưa có giao dịch hoặc chuyển khoản nào trong khoảng thời gian đã chọn." />
          )}

          {!loadingCombined && !isCombinedError && combinedItems.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3.5 py-2.5">Ngày</th>
                    <th className="px-3.5 py-2.5">Loại / Chi tiết</th>
                    <th className="px-3.5 py-2.5">Mô tả</th>
                    <th className="px-3.5 py-2.5 text-right">Số tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {combinedItems.map((item) => (
                    <tr
                      key={item.key}
                      className="transition-colors hover:bg-surface-hover/60"
                    >
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-ink-secondary tabular-nums">
                        {formatDate(item.date)}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${item.badgeClass}`}
                          >
                            {item.badgeLabel}
                          </span>
                          {item.subLabel && (
                            <span className="text-xs font-medium text-ink-primary">
                              {item.subLabel}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-primary">
                        {item.description}
                      </td>
                      <td
                        className={[
                          "whitespace-nowrap px-3.5 py-2.5 text-right font-semibold tabular-nums",
                          item.isNegative ? "text-expense" : "text-income",
                        ].join(" ")}
                      >
                        {item.isNegative ? "-" : "+"}
                        {formatMoney(item.amount, account.currency_code)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Tab 2: Lịch sử số dư (Snapshot) */}
      {activeTab === "balance" && (
        <>
          <FormError message={snapshotErr} />
          {snapshotMsg && (
            <p className="mb-3 rounded-lg border border-income-border bg-income-soft px-3 py-2 text-xs font-medium text-income">
              {snapshotMsg}
            </p>
          )}

          {loadingBalance && <Spinner label="Đang tải lịch sử số dư..." />}

          {isBalanceError && (
            <ErrorState
              message={accountErrorMessage(balanceError)}
              onRetry={() => refetchBalance()}
            />
          )}

          {!loadingBalance && !isBalanceError && history.length === 0 && (
            <EmptyState text="Chưa có bản ghi lịch sử số dư nào trong khoảng thời gian này." />
          )}

          {!loadingBalance && !isBalanceError && history.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Ngày ghi nhận</th>
                    <th className="px-4 py-2.5 text-right">Số dư</th>
                    <th className="px-4 py-2.5 text-right">Cập nhật lúc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {history.map((item) => (
                    <tr
                      key={item.snapshot_date}
                      className="transition-colors hover:bg-surface-hover/60"
                    >
                      <td className="px-4 py-2.5 font-medium text-ink-primary tabular-nums">
                        {formatDate(item.snapshot_date)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-ink-primary tabular-nums">
                        {formatMoney(item.balance, account.currency_code)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-ink-muted tabular-nums">
                        {formatDateTime(item.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
