import { useMemo, useState } from "react";
import { Camera } from "lucide-react";
import {
  useCategories,
  useTransactions,
  useTransfers,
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
import { accountErrorMessage } from "../errorMessages";
import { useAccountHistory, useAccounts, useSnapshotAccount } from "../hooks";

export default function AccountHistoryModal({ account, onClose }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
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
      return {
        key: `tx-${tx.id}`,
        date: tx.transaction_date,
        createdAt: tx.created_at,
        badgeLabel:
          tx.kind === "income"
            ? isEn
              ? "Income"
              : "Thu nhập"
            : isEn
              ? "Expense"
              : "Chi tiêu",
        badgeVariant: tx.kind === "income" ? "income" : "expense",
        subLabel: cat ? cat.name : "",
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
        badgeLabel: isEn ? "Transfer out" : "Chuyển đi",
        badgeVariant: "warning",
        subLabel: `${isEn ? "To:" : "Đến:"} ${toAcc?.name ?? tr.to_account_id}`,
        description:
          tr.description ||
          (isEn ? "Transfer between wallets" : "Chuyển tiền giữa hai ví"),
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
        badgeLabel: isEn ? "Transfer in" : "Nhận chuyển",
        badgeVariant: "transfer",
        subLabel: `${isEn ? "From:" : "Từ:"} ${fromAcc?.name ?? tr.from_account_id}`,
        description:
          tr.description ||
          (isEn ? "Received from another wallet" : "Nhận tiền từ ví khác"),
        isNegative: false,
        amount: tr.to_amount,
      };
    });

    return [...txItems, ...outItems, ...inItems].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
  }, [transactions, outTransfers, inTransfers, categoryMap, accountMap, isEn]);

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
        setSnapshotMsg(
          isEn
            ? `Saved balance snapshot for ${formatDate(res.snapshot_date)}.`
            : `Đã lưu snapshot số dư ngày ${formatDate(res.snapshot_date)}.`
        );
      },
      onError: (err) => setSnapshotErr(accountErrorMessage(err)),
    });
  }

  return (
    <Modal
      title={isEn ? `History — ${account.name}` : `Lịch sử — ${account.name}`}
      subtitle={
        <span>
          {isEn ? "Current balance:" : "Số dư hiện tại:"}{" "}
          <strong className="font-semibold text-ink-primary tabular-nums">
            {formatMoney(account.current_balance, account.currency_code)}
          </strong>
        </span>
      }
      titleId="history-modal-title"
      size="xl"
      onClose={onClose}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel={isEn ? "Wallet history view mode" : "Chế độ xem lịch sử ví"}
          size="sm"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: "transactions",
              label: isEn ? "Transactions" : "Giao dịch",
              count: combinedItems.length,
            },
            {
              value: "balance",
              label: isEn ? "Balance history" : "Lịch sử số dư",
            },
          ]}
        />

        {activeTab === "balance" && (
          <Button
            variant="primary"
            size="sm"
            loading={snapshotMutation.isPending}
            onClick={handleTakeSnapshot}
          >
            <Camera className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{isEn ? "Save today's snapshot" : "Chụp snapshot hôm nay"}</span>
          </Button>
        )}
      </div>

      {/* Bộ lọc ngày */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-[10px] border border-border-soft bg-surface p-3.5">
        <div>
          <label
            htmlFor="hist-start"
            className="block text-xs font-medium text-ink-secondary"
          >
            {isEn ? "From date" : "Từ ngày"}
          </label>
          <input
            id="hist-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 h-9 rounded-[10px] border border-border bg-shell px-3.5 text-xs text-ink-primary focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <div>
          <label
            htmlFor="hist-end"
            className="block text-xs font-medium text-ink-secondary"
          >
            {isEn ? "To date" : "Đến ngày"}
          </label>
          <input
            id="hist-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 h-9 rounded-[10px] border border-border bg-shell px-3.5 text-xs text-ink-primary focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        {(startDate || endDate) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStartDate("");
              setEndDate("");
            }}
          >
            {isEn ? "Clear filter" : "Xóa lọc"}
          </Button>
        )}
      </div>

      {activeTab === "transactions" && (
        <>
          {loadingCombined && (
            <Spinner
              label={
                isEn ? "Loading transaction history…" : "Đang tải lịch sử giao dịch…"
              }
            />
          )}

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
            <EmptyState
              text={
                isEn
                  ? "No transactions or transfers in this wallet for the selected date range."
                  : "Ví này chưa có giao dịch hoặc chuyển khoản nào trong khoảng thời gian đã chọn."
              }
            />
          )}

          {!loadingCombined && !isCombinedError && combinedItems.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
                <thead className="text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-3.5 pb-1 font-medium">
                      {isEn ? "Date" : "Ngày"}
                    </th>
                    <th className="px-3.5 pb-1 font-medium">
                      {isEn ? "Type & Details" : "Loại & Chi tiết"}
                    </th>
                    <th className="px-3.5 pb-1 font-medium">
                      {isEn ? "Description" : "Mô tả"}
                    </th>
                    <th className="px-3.5 pb-1 text-right font-medium">
                      {isEn ? "Amount" : "Số tiền"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {combinedItems.map((item) => (
                    <tr
                      key={item.key}
                      className="rounded-[10px] bg-surface transition-colors hover:bg-brand-50"
                    >
                      <td className="whitespace-nowrap rounded-[10px] px-3.5 py-3 text-ink-secondary tabular-nums">
                        {formatDate(item.date)}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={item.badgeVariant}>
                            {item.badgeLabel}
                          </Badge>
                          {item.subLabel && (
                            <span className="text-xs font-medium text-ink-primary">
                              {item.subLabel}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-ink-primary">
                        {item.description}
                      </td>
                      <td
                        className={[
                          "whitespace-nowrap rounded-[10px] px-3.5 py-3 text-right font-semibold tabular-nums",
                          item.isNegative ? "text-expense" : "text-income",
                        ].join(" ")}
                      >
                        {item.isNegative ? "−" : "+"}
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

      {activeTab === "balance" && (
        <>
          <FormError message={snapshotErr} />
          {snapshotMsg && (
            <p className="mb-3 rounded-[10px] border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-xs font-medium text-income">
              {snapshotMsg}
            </p>
          )}

          {loadingBalance && (
            <Spinner
              label={isEn ? "Loading balance history…" : "Đang tải lịch sử số dư…"}
            />
          )}

          {isBalanceError && (
            <ErrorState
              message={accountErrorMessage(balanceError)}
              onRetry={() => refetchBalance()}
            />
          )}

          {!loadingBalance && !isBalanceError && history.length === 0 && (
            <EmptyState
              text={
                isEn
                  ? "No balance history records in this date range."
                  : "Chưa có bản ghi lịch sử số dư nào trong khoảng thời gian này."
              }
            />
          )}

          {!loadingBalance && !isBalanceError && history.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
                <thead className="text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-4 pb-1 font-medium">
                      {isEn ? "Snapshot date" : "Ngày ghi nhận"}
                    </th>
                    <th className="px-4 pb-1 text-right font-medium">
                      {isEn ? "Balance" : "Số dư"}
                    </th>
                    <th className="px-4 pb-1 text-right font-medium">
                      {isEn ? "Updated at" : "Cập nhật lúc"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr
                      key={item.snapshot_date}
                      className="rounded-[10px] bg-surface transition-colors hover:bg-brand-50"
                    >
                      <td className="rounded-[10px] px-4 py-3 font-medium text-ink-primary tabular-nums">
                        {formatDate(item.snapshot_date)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink-primary tabular-nums">
                        {formatMoney(item.balance, account.currency_code)}
                      </td>
                      <td className="rounded-[10px] px-4 py-3 text-right text-xs text-ink-muted tabular-nums">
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

      <div className="mt-5 flex justify-end border-t border-border-soft pt-4">
        <Button variant="secondary" onClick={onClose}>
          {isEn ? "Close" : "Đóng"}
        </Button>
      </div>
    </Modal>
  );
}
