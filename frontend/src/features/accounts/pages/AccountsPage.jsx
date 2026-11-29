import { useMemo, useState } from "react";
import { ArrowLeftRight, Plus } from "lucide-react";
import { useAuth } from "@/features/auth";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import {
  Button,
  EmptyState,
  ErrorState,
  FormError,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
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

const ARCHIVE_OPTIONS = [
  { value: "false", label: "Đang dùng" },
  { value: "true", label: "Đã lưu trữ" },
];

export default function AccountsPage() {
  const { user } = useAuth();
  const isAdmin = Array.isArray(user?.roles) && user.roles.includes("admin");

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

  const kindOptions = useMemo(
    () => [
      { value: "all", label: "Tất cả", count: accountsByArchive.length },
      ...ACCOUNT_KINDS.map((k) => ({
        value: k.value,
        label: k.label,
        count: accountsByArchive.filter((a) => a.kind === k.value).length,
      })),
    ],
    [accountsByArchive]
  );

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
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.015em] text-ink-primary sm:text-[32px]">
            Ví & Tài khoản
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Theo dõi số dư, thẻ tín dụng và tổng tài sản ròng đa tiền tệ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => setShowFxModal(true)}>
            <ArrowLeftRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Tỷ giá VCB</span>
          </Button>
          <Button onClick={() => setFormModalState({ account: null })}>
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            <span>Thêm ví / thẻ</span>
          </Button>
        </div>
      </header>

      {isLoading && <Spinner label="Đang tải danh sách ví…" />}

      {isError && (
        <ErrorState message={accountErrorMessage(error)} onRetry={() => refetch()} />
      )}

      {!isLoading && !isError && (
        <>
          <AccountSummaryCards
            summary={data}
            onSyncRates={isAdmin ? handleQuickSyncRates : undefined}
            syncingRates={syncRatesMutation.isPending}
          />

          {syncNotice && (
            <p className="rounded-2xl bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
              {syncNotice}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              ariaLabel="Lọc theo loại ví"
              size="sm"
              options={kindOptions}
              value={kindFilter}
              onChange={(val) => setUrlFilters({ kind: val })}
            />

            <SegmentedControl
              ariaLabel="Trạng thái lưu trữ ví"
              size="sm"
              options={ARCHIVE_OPTIONS}
              value={showArchivedOnly ? "true" : "false"}
              onChange={(val) => setUrlFilters({ archived: val })}
            />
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
                    <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                    <span>Tạo ví đầu tiên</span>
                  </Button>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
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
