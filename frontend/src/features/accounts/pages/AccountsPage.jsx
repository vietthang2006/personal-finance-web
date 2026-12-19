import { useMemo, useState } from "react";
import { ArrowLeftRight, LayoutGrid, List, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormError,
  PageContainer,
  PageHeader,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
import { sumDecimals } from "@/shared/lib/decimalMath";
import { formatMoney } from "@/shared/lib/formatMoney";
import AccountCard from "../components/AccountCard";
import AccountFormModal from "../components/AccountFormModal";
import AccountHistoryModal from "../components/AccountHistoryModal";
import AccountRow from "../components/AccountRow";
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

const ASSET_KINDS = ACCOUNT_KINDS.filter((k) => k.value !== "credit_card");

function computeGroupSubtotal(accounts, defaultCurrency) {
  const baseValues = [];
  for (const acc of accounts) {
    if (acc.currency_code === defaultCurrency) {
      baseValues.push(acc.current_balance);
    } else if (acc.balance_base !== null && acc.balance_base !== undefined) {
      baseValues.push(acc.balance_base);
    }
  }
  if (baseValues.length === 0) return null;
  return sumDecimals(baseValues);
}

export default function AccountsPage() {
  const { t, lang } = useI18n();
  const isEn = lang === "en";
  const [urlFilters, setUrlFilters] = useUrlFilters(URL_DEFAULTS);
  const showArchivedOnly = urlFilters.archived === "true";
  const kindFilter = urlFilters.kind || "all";

  const [viewMode, setViewMode] = useState("grouped"); // "grouped" | "grid"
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

  const groupedSections = useMemo(() => {
    const assetGroups = ASSET_KINDS.map((kindDef) => {
      const items = filteredAccounts.filter((a) => a.kind === kindDef.value);
      return {
        key: kindDef.value,
        label: isEn ? (kindDef.enLabel ?? kindDef.label) : kindDef.label,
        items,
        subtotal: computeGroupSubtotal(items, defaultCurrency),
      };
    }).filter((g) => g.items.length > 0);

    const creditCards = filteredAccounts.filter((a) => a.kind === "credit_card");
    const creditSubtotal = computeGroupSubtotal(creditCards, defaultCurrency);

    return { assetGroups, creditCards, creditSubtotal };
  }, [filteredAccounts, defaultCurrency, isEn]);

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
      ...ACCOUNT_KINDS.map((k) => {
        const count = accountsByArchive.filter((a) => a.kind === k.value).length;
        return {
          value: k.value,
          label: isEn ? (k.enLabel ?? k.label) : k.label,
          count,
          muted: count === 0,
        };
      }),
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
    <PageContainer>
      <PageHeader
        title={t("nav.accounts")}
        subtitle={t("accounts.subtitle")}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowFxModal(true)}>
              <ArrowLeftRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{t("accounts.fxButton")}</span>
            </Button>
            <Button onClick={() => setFormModalState({ account: null })}>
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>{t("accounts.addButton")}</span>
            </Button>
          </>
        }
      />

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
            <p className="rounded-[12px] border border-income-border bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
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

            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                ariaLabel={t("accounts.title")}
                size="sm"
                options={archiveOptions}
                value={showArchivedOnly ? "true" : "false"}
                onChange={(val) => setUrlFilters({ archived: val })}
              />

              <div
                role="group"
                aria-label={isEn ? "View mode" : "Chế độ hiển thị"}
                className="inline-flex h-10 items-center rounded-[12px] border border-border bg-surface-2 p-1"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("grouped")}
                  aria-pressed={viewMode === "grouped"}
                  title={isEn ? "Grouped list view" : "Danh sách theo nhóm"}
                  className={[
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-semibold transition-colors",
                    viewMode === "grouped"
                      ? "bg-surface-1 text-ink-primary shadow-xs ring-1 ring-border"
                      : "text-ink-muted hover:text-ink-primary",
                  ].join(" ")}
                >
                  <List className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? "List" : "Danh sách"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-pressed={viewMode === "grid"}
                  title={isEn ? "Card grid view" : "Lưới thẻ"}
                  className={[
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-semibold transition-colors",
                    viewMode === "grid"
                      ? "bg-surface-1 text-ink-primary shadow-xs ring-1 ring-border"
                      : "text-ink-muted hover:text-ink-primary",
                  ].join(" ")}
                >
                  <LayoutGrid className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? "Cards" : "Lưới thẻ"}</span>
                </button>
              </div>
            </div>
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
          ) : viewMode === "grid" ? (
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
          ) : (
            <div className="space-y-6">
              {/* Assets Section */}
              {groupedSections.assetGroups.length > 0 && (
                <section aria-label={isEn ? "Assets" : "Tài sản"} className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-ink-primary">
                        {isEn ? "Assets" : "Tài sản"}
                      </h2>
                      <Badge variant="income" size="sm">
                        {groupedSections.assetGroups.reduce((acc, g) => acc + g.items.length, 0)}
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {groupedSections.assetGroups.map((group) => (
                      <Card key={group.key} tint="default" padding="none">
                        <div className="flex items-center justify-between gap-3 border-b border-border-soft bg-surface-2/70 px-4 py-3 sm:px-5">
                          <div className="flex items-center gap-2">
                            <h3 className="text-[13px] font-semibold text-ink-primary">
                              {group.label}
                            </h3>
                            <span className="text-xs text-ink-muted tabular-nums">
                              ({group.items.length})
                            </span>
                          </div>
                          {group.subtotal !== null && (
                            <span className="text-[13px] font-semibold text-ink-primary tabular-nums">
                              {formatMoney(group.subtotal, defaultCurrency)}
                            </span>
                          )}
                        </div>

                        <div className="divide-y divide-border-soft">
                          {group.items.map((account) => (
                            <AccountRow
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
                      </Card>
                    ))}
                  </div>
                </section>
              )}

              {/* Liabilities / Credit Cards Section */}
              {groupedSections.creditCards.length > 0 && (
                <section aria-label={isEn ? "Liabilities & Credit Cards" : "Dư nợ & Thẻ tín dụng"} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-ink-primary">
                        {isEn ? "Liabilities & Credit Cards" : "Dư nợ & Thẻ tín dụng"}
                      </h2>
                      <Badge variant="expense" size="sm">
                        {groupedSections.creditCards.length}
                      </Badge>
                    </div>
                  </div>

                  <Card tint="default" padding="none">
                    <div className="flex items-center justify-between gap-3 border-b border-border-soft bg-surface-2/70 px-4 py-3 sm:px-5">
                      <span className="text-[13px] font-semibold text-ink-primary">
                        {isEn ? "Credit Cards" : "Thẻ tín dụng"}
                      </span>
                      {groupedSections.creditSubtotal !== null && (
                        <span className="text-[13px] font-semibold text-expense tabular-nums">
                          {formatMoney(groupedSections.creditSubtotal, defaultCurrency)}
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-border-soft">
                      {groupedSections.creditCards.map((account) => (
                        <AccountRow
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
                  </Card>
                </section>
              )}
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
    </PageContainer>
  );
}
