import { useMemo, useState } from "react";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { Button, EmptyState, ErrorState, FormError, Spinner } from "@/shared/components";
import AccountCard from "../components/AccountCard";
import AccountFormModal from "../components/AccountFormModal";
import AccountHistoryModal from "../components/AccountHistoryModal";
import AccountSummaryCards from "../components/AccountSummaryCards";
import DeleteAccountModal from "../components/DeleteAccountModal";
import ExchangeRateModal from "../components/ExchangeRateModal";
import { ACCOUNT_KINDS } from "../constants";
import { accountErrorMessage } from "../errorMessages";
import {
  useAccounts,
  useArchiveAccount,
  useSyncExchangeRates,
  useUnarchiveAccount,
} from "../hooks";

const URL_DEFAULTS = {
  kind: "all",
  archived: "false",
};

export default function AccountsPage() {
  const [urlFilters, setUrlFilters] = useUrlFilters(URL_DEFAULTS);
  const showArchivedOnly = urlFilters.archived === "true";
  const kindFilter = urlFilters.kind || "all";

  const [formModalState, setFormModalState] = useState(null); // null | { account: Account | null }
  const [deletingAccount, setDeletingAccount] = useState(null);
  const [historyAccount, setHistoryAccount] = useState(null);
  const [showFxModal, setShowFxModal] = useState(false);
  const [actionError, setActionError] = useState("");
  const [syncNotice, setSyncNotice] = useState("");
  const [archivingId, setArchivingId] = useState(null);

  const { data, isLoading, isError, error, refetch } = useAccounts({
    includeArchived: showArchivedOnly,
  });

  const archiveMutation = useArchiveAccount();
  const unarchiveMutation = useUnarchiveAccount();
  const syncRatesMutation = useSyncExchangeRates();

  const accountsByArchive = useMemo(() => {
    const raw = data?.accounts ?? [];
    return showArchivedOnly
      ? raw.filter((acc) => acc.is_archived)
      : raw.filter((acc) => !acc.is_archived);
  }, [data?.accounts, showArchivedOnly]);

  const defaultCurrency = data?.default_currency ?? "VND";

  const filteredAccounts = useMemo(() => {
    if (kindFilter === "all") return accountsByArchive;
    return accountsByArchive.filter((acc) => acc.kind === kindFilter);
  }, [accountsByArchive, kindFilter]);

  function handleArchiveToggle(account) {
    setActionError("");
    setArchivingId(account.id);
    const mutation = account.is_archived ? unarchiveMutation : archiveMutation;
    mutation.mutate(account.id, {
      onError: (err) => setActionError(accountErrorMessage(err)),
      onSettled: () => setArchivingId(null),
    });
  }

  function handleQuickSyncRates() {
    setActionError("");
    setSyncNotice("");
    syncRatesMutation.mutate(undefined, {
      onSuccess: (res) => {
        setSyncNotice(
          res.inserted > 0
            ? `Đã đồng bộ ${res.inserted} bản ghi tỷ giá mới từ Vietcombank.`
            : "Tỷ giá VCB đã ở trạng thái mới nhất."
        );
      },
      onError: (err) => setActionError(accountErrorMessage(err)),
    });
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
            Quản lý Ví & Tài khoản
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Theo dõi số dư, thẻ tín dụng và tổng tài sản ròng theo đa tiền tệ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setShowFxModal(true)}>
            Tỷ giá VCB
          </Button>
          <Button onClick={() => setFormModalState({ account: null })}>
            + Thêm ví / thẻ
          </Button>
        </div>
      </header>

      {isLoading && <Spinner label="Đang tải danh sách ví..." />}

      {isError && (
        <ErrorState message={accountErrorMessage(error)} onRetry={() => refetch()} />
      )}

      {!isLoading && !isError && (
        <>
          <AccountSummaryCards
            summary={data}
            onSyncRates={handleQuickSyncRates}
            syncingRates={syncRatesMutation.isPending}
          />

          {syncNotice && (
            <p className="rounded-lg border border-income-border bg-income-soft px-3.5 py-2.5 text-xs font-medium text-income">
              {syncNotice}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setUrlFilters({ kind: "all" })}
                className={[
                  "inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  kindFilter === "all"
                    ? "bg-brand-soft text-brand"
                    : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
                ].join(" ")}
              >
                Tất cả ({accountsByArchive.length})
              </button>
              {ACCOUNT_KINDS.map((k) => {
                const count = accountsByArchive.filter((a) => a.kind === k.value).length;
                return (
                  <button
                    key={k.value}
                    type="button"
                    onClick={() => setUrlFilters({ kind: k.value })}
                    className={[
                      "inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                      kindFilter === k.value
                        ? "bg-brand-soft text-brand"
                        : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
                    ].join(" ")}
                  >
                    {k.label} ({count})
                  </button>
                );
              })}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary select-none hover:text-ink-primary">
              <input
                type="checkbox"
                checked={showArchivedOnly}
                onChange={(e) =>
                  setUrlFilters({ archived: e.target.checked ? "true" : "false" })
                }
                className="size-3.5 rounded border-border-strong accent-brand"
              />
              <span>Chỉ hiện ví đã lưu trữ</span>
            </label>
          </div>

          <FormError message={actionError} />

          {filteredAccounts.length === 0 ? (
            <EmptyState
              text={
                showArchivedOnly
                  ? "Chưa có ví nào được lưu trữ."
                  : accountsByArchive.length === 0
                    ? "Bạn chưa có ví hoặc tài khoản nào."
                    : "Không có ví nào phù hợp với bộ lọc hiện tại."
              }
              action={
                !showArchivedOnly &&
                accountsByArchive.length === 0 && (
                  <Button onClick={() => setFormModalState({ account: null })}>
                    Tạo ví đầu tiên
                  </Button>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredAccounts.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  defaultCurrency={defaultCurrency}
                  archivingId={archivingId}
                  onEdit={(acc) => setFormModalState({ account: acc })}
                  onDelete={(acc) => setDeletingAccount(acc)}
                  onArchiveToggle={handleArchiveToggle}
                  onViewHistory={(acc) => setHistoryAccount(acc)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {formModalState && (
        <AccountFormModal
          account={formModalState.account}
          defaultCurrency={defaultCurrency}
          onClose={() => setFormModalState(null)}
        />
      )}

      {deletingAccount && (
        <DeleteAccountModal
          account={deletingAccount}
          onClose={() => setDeletingAccount(null)}
        />
      )}

      {historyAccount && (
        <AccountHistoryModal
          account={historyAccount}
          onClose={() => setHistoryAccount(null)}
        />
      )}

      {showFxModal && (
        <ExchangeRateModal onClose={() => setShowFxModal(false)} />
      )}
    </section>
  );
}
