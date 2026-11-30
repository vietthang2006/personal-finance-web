import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileUp,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useAccounts } from "@/features/accounts";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Select,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import CategoriesTab from "../components/CategoriesTab";
import DeleteTransactionModal from "../components/DeleteTransactionModal";
import DeleteTransactionsBulkModal from "../components/DeleteTransactionsBulkModal";
import TagsTab from "../components/TagsTab";
import TransactionDetailModal from "../components/TransactionDetailModal";
import TransactionFormModal from "../components/TransactionFormModal";
import TransactionInfoModal from "../components/TransactionInfoModal";
import TransfersTab from "../components/TransfersTab";
import { transactionErrorMessage } from "../errorMessages";
import { useCategories, useTransactions } from "../hooks";

const TABS = [
  { id: "transactions", label: "Giao dịch Thu / Chi" },
  { id: "transfers", label: "Chuyển khoản" },
  { id: "categories", label: "Danh mục" },
  { id: "tags", label: "Nhãn" },
];

function getSourceLabel(source, isEn) {
  const map = {
    import: isEn ? "Statement" : "Sao kê",
    goal: isEn ? "Goal" : "Mục tiêu",
    loan: isEn ? "Loan" : "Khoản vay",
  };
  return map[source] ?? source;
}

const PAGE_SIZE = 20;

const URL_DEFAULTS = {
  tab: "transactions",
  account_id: "",
  kind: "",
  category_id: "",
  from_date: "",
  to_date: "",
  page: "1",
};

export default function TransactionsPage() {
  const { t, lang } = useI18n();
  const isEn = lang === "en";
  const [filters, setFilters, resetFilters] = useUrlFilters(URL_DEFAULTS);
  const activeTab = TABS.some((t) => t.id === filters.tab)
    ? filters.tab
    : "transactions";
  const page = Math.max(1, Number(filters.page) || 1);

  const [formState, setFormState] = useState(null); // null | { transaction: tx | null }
  const [viewingTx, setViewingTx] = useState(null);
  const [detailTx, setDetailTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeletingTxs, setBulkDeletingTxs] = useState(null);
  const selectAllRef = useRef(null);

  const { data: accountsData } = useAccounts({ includeArchived: true });
  const accounts = useMemo(
    () => accountsData?.accounts ?? [],
    [accountsData?.accounts]
  );

  const { data: categories = [] } = useCategories({ includeInactive: true });

  const queryParams = useMemo(
    () => ({
      account_id: filters.account_id || undefined,
      kind: filters.kind || undefined,
      category_id: filters.category_id ? Number(filters.category_id) : undefined,
      from_date: filters.from_date || undefined,
      to_date: filters.to_date || undefined,
      offset: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    }),
    [filters, page]
  );

  const {
    data: transactions = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useTransactions(queryParams);

  const deletableTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.source !== "goal" && tx.source !== "loan"
      ),
    [transactions]
  );

  const selectedIdSet = useMemo(() => {
    const allowed = new Set(deletableTransactions.map((t) => t.id));
    return new Set(selectedIds.filter((id) => allowed.has(id)));
  }, [deletableTransactions, selectedIds]);

  const selectedTransactions = useMemo(
    () => deletableTransactions.filter((t) => selectedIdSet.has(t.id)),
    [deletableTransactions, selectedIdSet]
  );

  const allDeletableSelected =
    deletableTransactions.length > 0 &&
    selectedTransactions.length === deletableTransactions.length;
  const someDeletableSelected =
    selectedTransactions.length > 0 && !allDeletableSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someDeletableSelected;
    }
  }, [someDeletableSelected]);

  function toggleSelectAll() {
    if (allDeletableSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(deletableTransactions.map((t) => t.id));
    }
  }

  function toggleSelectRow(txId) {
    setSelectedIds((prev) =>
      prev.includes(txId)
        ? prev.filter((id) => id !== txId)
        : [...prev, txId]
    );
  }

  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const hasTxFilters = Boolean(
    filters.account_id ||
      filters.kind ||
      filters.category_id ||
      filters.from_date ||
      filters.to_date
  );

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.015em] text-ink-primary sm:text-[32px]">
            {t("transactions.title")}
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            {t("transactions.subtitle")}
          </p>
        </div>

        {activeTab === "transactions" && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/imports"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-50 px-4 text-sm font-semibold text-brand-700 transition-colors duration-200 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <FileUp className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{t("nav.imports")}</span>
            </Link>
            <Button onClick={() => setFormState({ transaction: null })}>
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>{t("transactions.addTx")}</span>
            </Button>
          </div>
        )}
      </header>

      {/* Điều hướng 4 tab dạng SegmentedControl */}
      <div>
        <SegmentedControl
          ariaLabel={t("transactions.title")}
          options={[
            { value: "transactions", label: t("transactions.tabTransactions") },
            { value: "transfers", label: t("transactions.tabTransfers") },
            { value: "categories", label: t("transactions.tabCategories") },
            { value: "tags", label: t("transactions.tabTags") },
          ]}
          value={activeTab}
          onChange={(tabId) => setFilters({ tab: tabId })}
        />
      </div>

      {/* Tab 1: Giao dịch Thu / Chi */}
      {activeTab === "transactions" && (
        <div className="space-y-4">
          <Card tint="default" padding="sm">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-40 flex-1 sm:flex-none">
                <Select
                  id="f-tx-acc"
                  label={isEn ? "Wallet" : "Ví"}
                  size="sm"
                  className="bg-shell"
                  value={filters.account_id}
                  onChange={(e) =>
                    setFilters({ account_id: e.target.value, page: "1" })
                  }
                >
                  <option value="">{isEn ? "All wallets" : "Tất cả ví"}</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="min-w-32 flex-1 sm:flex-none">
                <Select
                  id="f-tx-kind"
                  label={isEn ? "Type" : "Loại"}
                  size="sm"
                  className="bg-shell"
                  value={filters.kind}
                  onChange={(e) =>
                    setFilters({
                      kind: e.target.value,
                      category_id: "",
                      page: "1",
                    })
                  }
                >
                  <option value="">{isEn ? "All" : "Tất cả"}</option>
                  <option value="expense">{isEn ? "Expense" : "Chi tiêu"}</option>
                  <option value="income">{isEn ? "Income" : "Thu nhập"}</option>
                </Select>
              </div>

              <div className="min-w-40 flex-1 sm:flex-none">
                <Select
                  id="f-tx-cat"
                  label={isEn ? "Category" : "Danh mục"}
                  size="sm"
                  className="bg-shell"
                  value={filters.category_id}
                  onChange={(e) =>
                    setFilters({ category_id: e.target.value, page: "1" })
                  }
                >
                  <option value="">{isEn ? "All" : "Tất cả"}</option>
                  {categories
                    .filter((c) => !filters.kind || c.kind === filters.kind)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="f-tx-start"
                  className="text-xs font-medium text-ink-secondary"
                >
                  {isEn ? "From date" : "Từ ngày"}
                </label>
                <input
                  id="f-tx-start"
                  type="date"
                  value={filters.from_date}
                  onChange={(e) =>
                    setFilters({ from_date: e.target.value, page: "1" })
                  }
                  className="h-9 rounded-full border border-border-strong/70 bg-shell px-3.5 text-xs text-ink-primary transition-colors hover:border-brand-200 focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="f-tx-end"
                  className="text-xs font-medium text-ink-secondary"
                >
                  {isEn ? "To date" : "Đến ngày"}
                </label>
                <input
                  id="f-tx-end"
                  type="date"
                  value={filters.to_date}
                  onChange={(e) =>
                    setFilters({ to_date: e.target.value, page: "1" })
                  }
                  className="h-9 rounded-full border border-border-strong/70 bg-shell px-3.5 text-xs text-ink-primary transition-colors hover:border-brand-200 focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15"
                />
              </div>

              {hasTxFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => resetFilters(["tab"])}
                >
                  <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "Clear filters" : "Xóa lọc"}</span>
                </Button>
              )}
            </div>
          </Card>

          {isLoading && (
            <Spinner label={isEn ? "Loading transactions…" : "Đang tải danh sách giao dịch…"} />
          )}

          {isError && (
            <ErrorState
              message={transactionErrorMessage(error)}
              onRetry={() => refetch()}
            />
          )}

          {!isLoading && !isError && transactions.length === 0 && (
            <EmptyState
              text={
                page > 1
                  ? isEn
                    ? "No transactions on this page."
                    : "Không còn giao dịch ở trang này."
                  : isEn
                    ? "No matching transactions found."
                    : "Chưa có giao dịch nào phù hợp."
              }
              action={
                page > 1 ? (
                  <Button
                    variant="secondary"
                    onClick={() => setFilters({ page: String(page - 1) })}
                  >
                    {isEn ? "Previous page" : "Quay lại trang trước"}
                  </Button>
                ) : (
                  <Button onClick={() => setFormState({ transaction: null })}>
                    <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                    <span>{isEn ? "Add first transaction" : "Tạo giao dịch đầu tiên"}</span>
                  </Button>
                )
              }
            />
          )}

          {!isLoading && !isError && transactions.length > 0 && (
            <Card tint="default" padding="none">
              {selectedTransactions.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft bg-brand-50/75 px-5 py-3">
                  <span className="text-[13px] font-medium text-ink-primary tabular-nums">
                    {isEn ? "Selected" : "Đã chọn"}{" "}
                    <strong className="font-semibold text-brand-700">
                      {selectedTransactions.length}
                    </strong>{" "}
                    {isEn ? "transactions" : "giao dịch"}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedIds([])}
                    >
                      {isEn ? "Deselect" : "Bỏ chọn"}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setBulkDeletingTxs(selectedTransactions)}
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {isEn
                          ? `Delete ${selectedTransactions.length}`
                          : `Xóa ${selectedTransactions.length} giao dịch`}
                      </span>
                    </Button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-surface text-xs font-medium text-ink-muted">
                    <tr>
                      <th className="w-11 py-4 pl-5 pr-2">
                        <input
                          ref={selectAllRef}
                          type="checkbox"
                          checked={allDeletableSelected}
                          disabled={deletableTransactions.length === 0}
                          onChange={toggleSelectAll}
                          aria-label={isEn ? "Select all deletable transactions" : "Chọn tất cả giao dịch có thể xóa trên trang"}
                          className="size-4 cursor-pointer rounded border-border-strong accent-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
                        />
                      </th>
                      <th className="px-4 py-4 font-medium">{isEn ? "Transaction" : "Giao dịch"}</th>
                      <th className="hidden px-4 py-4 font-medium md:table-cell">{isEn ? "Wallet" : "Ví"}</th>
                      <th className="hidden px-4 py-4 font-medium sm:table-cell">{isEn ? "Date" : "Ngày"}</th>
                      <th className="px-4 py-4 text-right font-medium">{isEn ? "Amount" : "Số tiền"}</th>
                      <th className="px-5 py-4 text-right font-medium">{isEn ? "Actions" : "Thao tác"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-soft/60">
                    {transactions.map((tx) => {
                      const acc = accountMap[tx.account_id];
                      const cat = tx.category_id ? categoryMap[tx.category_id] : null;
                      const isExpense = tx.kind === "expense";
                      const isLockedSource =
                        tx.source === "goal" || tx.source === "loan";
                      const TypeIcon = isExpense ? ArrowUpRight : ArrowDownLeft;
                      const categoryLabel =
                        cat?.name ??
                        (isExpense
                          ? isEn
                            ? "Expense"
                            : "Chi tiêu"
                          : isEn
                            ? "Income"
                            : "Thu nhập");
                      const merchantText = tx.merchant?.trim() || "";

                      const isSelected = selectedIdSet.has(tx.id);

                      return (
                        <tr
                          key={tx.id}
                          className={[
                            "transition-colors duration-200",
                            isSelected ? "bg-brand-50/50 hover:bg-brand-50/80" : "hover:bg-shell",
                          ].join(" ")}
                        >
                          <td className="w-11 py-3.5 pl-5 pr-2">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={isLockedSource}
                              onChange={() => toggleSelectRow(tx.id)}
                              aria-label={
                                isEn
                                  ? `Select transaction ${categoryLabel}`
                                  : `Chọn giao dịch ${categoryLabel}`
                              }
                              title={
                                isLockedSource
                                  ? isEn
                                    ? "Transactions linked to a Goal or Loan cannot be deleted directly"
                                    : "Giao dịch liên kết Mục tiêu / Khoản vay không thể xóa trực tiếp"
                                  : isEn
                                    ? "Select transaction"
                                    : "Chọn giao dịch"
                              }
                              className="size-4 cursor-pointer rounded border-border-strong accent-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex min-w-0 items-center gap-3.5">
                              <Avatar
                                icon={<TypeIcon strokeWidth={1.85} />}
                                tone={isExpense ? "expense" : "income"}
                                size="md"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-ink-primary">
                                  {categoryLabel}
                                </p>
                                {(merchantText || tx.source !== "manual") && (
                                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                                    {merchantText && (
                                      <span className="truncate">{merchantText}</span>
                                    )}
                                    <span className="md:hidden">
                                      {merchantText ? "· " : ""}
                                      {acc?.name ?? tx.account_id}
                                    </span>
                                    <span className="sm:hidden tabular-nums">
                                      · {formatDate(tx.transaction_date)}
                                    </span>
                                    {tx.source !== "manual" && (
                                      <Badge
                                        variant="neutral"
                                        icon={isLockedSource ? <Lock strokeWidth={1.8} /> : null}
                                      >
                                        {getSourceLabel(tx.source, isEn)}
                                      </Badge>
                                    )}
                                  </div>
                                )}
                                {!merchantText && tx.source === "manual" && (
                                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted md:hidden">
                                    <span>{acc?.name ?? tx.account_id}</span>
                                    <span className="sm:hidden tabular-nums">
                                      · {formatDate(tx.transaction_date)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="hidden whitespace-nowrap px-4 py-3.5 text-[13px] text-ink-secondary md:table-cell">
                            {acc?.name ?? tx.account_id}
                          </td>

                          <td className="hidden whitespace-nowrap px-4 py-3.5 text-[13px] text-ink-muted tabular-nums sm:table-cell">
                            {formatDate(tx.transaction_date)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <p
                              className={[
                                "text-[15px] font-semibold tabular-nums",
                                isExpense ? "text-expense" : "text-income",
                              ].join(" ")}
                            >
                              {isExpense ? "−" : "+"}
                              {formatMoney(tx.amount, acc?.currency_code ?? "VND")}
                            </p>
                            <p className="mt-0.5 text-xs text-ink-muted">
                              {isExpense
                                ? isEn
                                  ? "Expense"
                                  : "Chi tiêu"
                                : isEn
                                  ? "Income"
                                  : "Thu nhập"}
                            </p>
                          </td>

                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setViewingTx(tx)}
                                aria-label={isEn ? "Transaction details" : "Chi tiết giao dịch"}
                                title={isEn ? "Transaction details" : "Chi tiết giao dịch"}
                              >
                                <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                                <span className="hidden xl:inline">{isEn ? "Details" : "Chi tiết"}</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDetailTx(tx)}
                                aria-label={isEn ? "Receipts and tags" : "Hóa đơn và nhãn"}
                                title={isEn ? "Receipts / Tags" : "Hóa đơn / Nhãn"}
                              >
                                <Paperclip className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                                <span className="hidden xl:inline">{isEn ? "Receipts" : "Hóa đơn"}</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setFormState({ transaction: tx })}
                                aria-label={isEn ? "Edit transaction" : "Sửa giao dịch"}
                                title={isEn ? "Edit" : "Sửa"}
                              >
                                <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                                <span className="hidden xl:inline">{isEn ? "Edit" : "Sửa"}</span>
                              </Button>
                              <Button
                                variant="danger-subtle"
                                size="sm"
                                disabled={isLockedSource}
                                aria-label="Xóa giao dịch"
                                title={
                                  isLockedSource
                                    ? "Giao dịch liên kết Mục tiêu / Khoản vay không thể xóa trực tiếp"
                                    : "Xóa giao dịch"
                                }
                                onClick={() => setDeletingTx(tx)}
                              >
                                <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {(page > 1 || transactions.length === PAGE_SIZE) && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft px-5 py-3.5 text-xs text-ink-secondary">
                  <span className="tabular-nums">
                    {isEn
                      ? `Page ${page} · Showing ${transactions.length} transactions`
                      : `Trang ${page} · Hiển thị ${transactions.length} giao dịch`}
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
                      disabled={transactions.length < PAGE_SIZE}
                      onClick={() => setFilters({ page: String(page + 1) })}
                    >
                      <span>{isEn ? "Next" : "Sau"}</span>
                      <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {activeTab === "transfers" && <TransfersTab accounts={accounts} />}
      {activeTab === "categories" && <CategoriesTab />}
      {activeTab === "tags" && <TagsTab />}

      {formState && (
        <TransactionFormModal
          transaction={formState.transaction}
          accounts={accounts}
          onClose={() => setFormState(null)}
        />
      )}

      {viewingTx && (
        <TransactionInfoModal
          transaction={viewingTx}
          account={accountMap[viewingTx.account_id]}
          category={
            viewingTx.category_id ? categoryMap[viewingTx.category_id] : null
          }
          onClose={() => setViewingTx(null)}
          onEdit={(tx) => setFormState({ transaction: tx })}
          onOpenAttachments={(tx) => setDetailTx(tx)}
        />
      )}

      {detailTx && (
        <TransactionDetailModal
          transaction={detailTx}
          onClose={() => setDetailTx(null)}
        />
      )}

      {deletingTx && (
        <DeleteTransactionModal
          transaction={deletingTx}
          onClose={() => setDeletingTx(null)}
        />
      )}

      {bulkDeletingTxs && (
        <DeleteTransactionsBulkModal
          transactions={bulkDeletingTxs}
          onClose={() => setBulkDeletingTxs(null)}
          onDeleted={(deletedIds) => {
            if (deletedIds?.length) {
              setSelectedIds((prev) =>
                prev.filter((id) => !deletedIds.includes(id))
              );
            }
          }}
        />
      )}
    </section>
  );
}
