import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAccounts } from "@/features/accounts";
import { Button, EmptyState, ErrorState, Select, Spinner } from "@/shared/components";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import CategoriesTab from "../components/CategoriesTab";
import DeleteTransactionModal from "../components/DeleteTransactionModal";
import TagsTab from "../components/TagsTab";
import TransactionDetailModal from "../components/TransactionDetailModal";
import TransactionFormModal from "../components/TransactionFormModal";
import TransfersTab from "../components/TransfersTab";
import { TRANSACTION_KIND_MAP } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import { useCategories, useTransactions } from "../hooks";

const TABS = [
  { id: "transactions", label: "Giao dịch Thu / Chi" },
  { id: "transfers", label: "Chuyển khoản" },
  { id: "categories", label: "Danh mục" },
  { id: "tags", label: "Nhãn (Tags)" },
];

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
  const [filters, setFilters, resetFilters] = useUrlFilters(URL_DEFAULTS);
  const activeTab = TABS.some((t) => t.id === filters.tab)
    ? filters.tab
    : "transactions";
  const page = Math.max(1, Number(filters.page) || 1);

  const [formState, setFormState] = useState(null); // null | { transaction: tx | null }
  const [detailTx, setDetailTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);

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
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
            Giao dịch, Danh mục & Chuyển khoản
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Ghi nhận thu chi, đính kèm hóa đơn, chuyển tiền giữa các ví và quản lý danh
            mục.
          </p>
        </div>

        {activeTab === "transactions" && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/imports"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Nhập sao kê
            </Link>
            <Button onClick={() => setFormState({ transaction: null })}>
              + Thêm giao dịch
            </Button>
          </div>
        )}
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap gap-5 border-b border-border">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilters({ tab: tab.id })}
            className={[
              "-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
              activeTab === tab.id
                ? "border-brand text-ink-primary"
                : "border-transparent text-ink-secondary hover:text-ink-primary",
            ].join(" ")}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Giao dịch Thu / Chi */}
      {activeTab === "transactions" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-3.5">
            <div className="min-w-40">
              <Select
                id="f-tx-acc"
                label="Ví"
                size="sm"
                value={filters.account_id}
                onChange={(e) =>
                  setFilters({ account_id: e.target.value, page: "1" })
                }
              >
                <option value="">Tất cả ví</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="min-w-32">
              <Select
                id="f-tx-kind"
                label="Loại"
                size="sm"
                value={filters.kind}
                onChange={(e) =>
                  setFilters({
                    kind: e.target.value,
                    category_id: "",
                    page: "1",
                  })
                }
              >
                <option value="">Tất cả</option>
                <option value="expense">Chi tiêu</option>
                <option value="income">Thu nhập</option>
              </Select>
            </div>

            <div className="min-w-40">
              <Select
                id="f-tx-cat"
                label="Danh mục"
                size="sm"
                value={filters.category_id}
                onChange={(e) =>
                  setFilters({ category_id: e.target.value, page: "1" })
                }
              >
                <option value="">Tất cả</option>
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
                Từ ngày
              </label>
              <input
                id="f-tx-start"
                type="date"
                value={filters.from_date}
                onChange={(e) =>
                  setFilters({ from_date: e.target.value, page: "1" })
                }
                className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary transition-colors hover:border-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="f-tx-end"
                className="text-xs font-medium text-ink-secondary"
              >
                Đến ngày
              </label>
              <input
                id="f-tx-end"
                type="date"
                value={filters.to_date}
                onChange={(e) =>
                  setFilters({ to_date: e.target.value, page: "1" })
                }
                className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink-primary transition-colors hover:border-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>

            {hasTxFilters && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => resetFilters(["tab"])}
              >
                Xóa lọc
              </Button>
            )}
          </div>

          {isLoading && <Spinner label="Đang tải danh sách giao dịch..." />}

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
                  ? "Không còn giao dịch ở trang này."
                  : "Chưa có giao dịch nào phù hợp."
              }
              action={
                page > 1 ? (
                  <Button
                    variant="secondary"
                    onClick={() => setFilters({ page: String(page - 1) })}
                  >
                    Quay lại trang trước
                  </Button>
                ) : (
                  <Button onClick={() => setFormState({ transaction: null })}>
                    Tạo giao dịch đầu tiên
                  </Button>
                )
              }
            />
          )}

          {!isLoading && !isError && transactions.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-wider uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3">Ngày</th>
                      <th className="px-4 py-3">Loại & Danh mục</th>
                      <th className="px-4 py-3">Ví</th>
                      <th className="px-4 py-3">Mô tả / Đối tác</th>
                      <th className="px-4 py-3 text-right">Số tiền</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {transactions.map((tx) => {
                      const acc = accountMap[tx.account_id];
                      const cat = tx.category_id ? categoryMap[tx.category_id] : null;
                      const kindInfo = TRANSACTION_KIND_MAP[tx.kind] ?? {
                        label: tx.kind,
                        badgeClass: "border-border bg-surface-subtle text-ink-secondary",
                      };
                      const isExpense = tx.kind === "expense";
                      const isLockedSource =
                        tx.source === "goal" || tx.source === "loan";

                      return (
                        <tr
                          key={tx.id}
                          className="transition-colors hover:bg-surface-hover/60"
                        >
                          <td className="whitespace-nowrap px-4 py-3 text-ink-secondary tabular-nums">
                            {formatDate(tx.transaction_date)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${kindInfo.badgeClass}`}
                              >
                                {kindInfo.label}
                              </span>
                              {cat && (
                                <span className="text-xs font-medium text-ink-primary">
                                  {cat.icon ? `${cat.icon} ` : ""}
                                  {cat.name}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                            {acc?.name ?? tx.account_id}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink-primary">
                              {tx.merchant || tx.description || "—"}
                            </p>
                            {tx.merchant && tx.description && (
                              <p className="mt-0.5 text-xs text-ink-secondary">
                                {tx.description}
                              </p>
                            )}
                            {tx.source !== "manual" && (
                              <span className="mt-1 inline-block rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 text-[11px] text-ink-muted">
                                Nguồn: {tx.source}
                              </span>
                            )}
                          </td>
                          <td
                            className={[
                              "whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums",
                              isExpense ? "text-expense" : "text-income",
                            ].join(" ")}
                          >
                            {isExpense ? "-" : "+"}
                            {formatMoney(tx.amount, acc?.currency_code ?? "VND")}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setDetailTx(tx)}
                              >
                                Hóa đơn / Nhãn
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setFormState({ transaction: tx })}
                              >
                                Sửa
                              </Button>
                              <Button
                                variant="danger-subtle"
                                size="sm"
                                disabled={isLockedSource}
                                title={
                                  isLockedSource
                                    ? "Giao dịch liên kết Mục tiêu / Khoản vay không thể xóa trực tiếp"
                                    : undefined
                                }
                                onClick={() => setDeletingTx(tx)}
                              >
                                Xóa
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
                <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-ink-secondary">
                  <span>
                    Trang {page} • Hiển thị {transactions.length} giao dịch
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setFilters({ page: String(page - 1) })}
                    >
                      Trang trước
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={transactions.length < PAGE_SIZE}
                      onClick={() => setFilters({ page: String(page + 1) })}
                    >
                      Trang sau
                    </Button>
                  </div>
                </div>
              )}
            </div>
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
    </section>
  );
}
