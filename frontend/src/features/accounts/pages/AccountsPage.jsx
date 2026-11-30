import { useMemo, useState } from "react";
import { ArrowLeftRight, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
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

export default function AccountsPage() {
  const { t, lang } = useI18n();
  const isEn = lang === "en";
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

  const archiveOptions = useMemo(
    () => [
      { value: "false", label: t("accounts.activeTab") },
      { value: "true", label: t("accounts.archivedTab") },
    ],
    [t]
  );

  const kindOptions = useMemo(
    () => [
      { value: "all", label: t("accounts.allKinds"), count: accountsByArchive.length },
      ...ACCOUNT_KINDS.map((k) => ({
        value: k.value,
        label: isEn ? (k.enLabel ?? k.label) : k.label,
        count: accountsByArchive.filter((a) => a.kind === k.value).length,
      })),
    ],
    [accountsByArchive, isEn, t]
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
            ? t("accounts.syncSuccess", { count: res.inserted })
            : t("accounts.syncUpToDate")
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
            {t("accounts.title")}
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            {t("accounts.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => setShowFxModal(true)}>
            <ArrowLeftRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{t("accounts.fxButton")}</span>
          </Button>
          <Button onClick={() => setFormModalState({ account: null })}>
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            <span>{t("accounts.addButton")}</span>
          </Button>
        </div>
      </header>

      {isLoading && <Spinner label={t("accounts.loading")} />}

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
              ariaLabel={t("accounts.title")}
              size="sm"
              options={archiveOptions}
              value={showArchivedOnly ? "true" : "false"}
              onChange={(val) => setUrlFilters({ archived: val })}
            />
          </div>

          <FormError message={actionError} />

          {filteredAccounts.length === 0 ? (
            <EmptyState
              text={
                showArchivedOnly
                  ? t("accounts.emptyArchived")
                  : accountsByArchive.length === 0
                    ? t("accounts.emptyActive")
                    : t("accounts.emptyKind")
              }
              action={
                !showArchivedOnly &&
                accountsByArchive.length === 0 && (
                  <Button onClick={() => setFormModalState({ account: null })}>
                    <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                    <span>{t("accounts.addButton")}</span>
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
