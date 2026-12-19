import { useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormError,
  Modal,
  Select,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { RATE_TYPES, SUPPORTED_CURRENCIES } from "../constants";
import { accountErrorMessage } from "../errorMessages";
import { useLatestExchangeRate, useSyncExchangeRates } from "../hooks";

export default function ExchangeRateModal({ onClose }) {
  const { t, lang } = useI18n();
  const isEn = lang === "en";
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [targetCurrency, setTargetCurrency] = useState("VND");
  const [rateType, setRateType] = useState("transfer_buy");
  const [syncResult, setSyncResult] = useState(null);
  const [syncError, setSyncError] = useState("");

  const {
    data: rateData,
    isLoading,
    isError,
    error,
    refetch,
  } = useLatestExchangeRate({
    baseCurrency,
    targetCurrency,
    rateType,
    source: "VCB",
  });

  const syncMutation = useSyncExchangeRates();

  function handleSync() {
    setSyncError("");
    setSyncResult(null);
    syncMutation.mutate(undefined, {
      onSuccess: (res) => {
        setSyncResult(res);
      },
      onError: (err) => {
        setSyncError(accountErrorMessage(err));
      },
    });
  }

  return (
    <Modal
      title={t("accounts.fxModalTitle")}
      subtitle={t("accounts.fxModalSubtitle")}
      titleId="exchange-rate-modal-title"
      size="lg"
      onClose={onClose}
      disableClose={syncMutation.isPending}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border-soft bg-surface p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-primary">
            {t("accounts.fxSyncTitle")}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
            {t("accounts.fxSyncDesc")}
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          loading={syncMutation.isPending}
          onClick={handleSync}
        >
          <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{t("accounts.fxSyncNow")}</span>
        </Button>
      </div>

      <FormError message={syncError} />

      {syncResult && (
        <div className="mb-4 rounded-[10px] border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-xs font-medium text-income">
          {syncResult.inserted > 0
            ? t("accounts.syncSuccess", { count: syncResult.inserted })
            : t("accounts.syncUpToDate")}
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Select
          id="fx-base"
          label={t("accounts.fxBaseCurrency")}
          size="sm"
          value={baseCurrency}
          onChange={(e) => setBaseCurrency(e.target.value)}
        >
          {SUPPORTED_CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </Select>

        <Select
          id="fx-target"
          label={t("accounts.fxTargetCurrency")}
          size="sm"
          value={targetCurrency}
          onChange={(e) => setTargetCurrency(e.target.value)}
        >
          {SUPPORTED_CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </Select>

        <Select
          id="fx-rate-type"
          label={t("accounts.fxRateType")}
          size="sm"
          value={rateType}
          onChange={(e) => setRateType(e.target.value)}
        >
          {RATE_TYPES.map((rt) => (
            <option key={rt.value} value={rt.value}>
              {isEn ? (rt.enLabel ?? rt.label) : rt.label}
            </option>
          ))}
        </Select>
      </div>

      {baseCurrency === targetCurrency ? (
        <EmptyState text={t("accounts.fxSameCurrency")} />
      ) : (
        <>
          {isLoading && <Spinner label={t("accounts.fxLookingUp")} />}

          {isError && error?.status === 404 && (
            <EmptyState
              text={t("accounts.fxNotFound", { base: baseCurrency, target: targetCurrency })}
              action={
                <Button
                  size="sm"
                  loading={syncMutation.isPending}
                  onClick={handleSync}
                >
                  {t("accounts.fxSyncFromVcb")}
                </Button>
              }
            />
          )}

          {isError && error?.status !== 404 && (
            <ErrorState
              message={accountErrorMessage(error)}
              onRetry={() => refetch()}
            />
          )}

          {!isLoading && !isError && rateData && (
            <div className="rounded-[10px] border border-border-strong/50 border-t-2 border-t-brand-500 bg-surface p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-ink-secondary">
                    {t("accounts.fxRateDisplay", {
                      base: rateData.base_currency,
                      target: rateData.target_currency,
                    })}
                  </p>
                  <p className="mt-1.5 text-[28px] font-semibold tracking-[-0.02em] text-ink-primary tabular-nums">
                    {Number(rateData.rate).toLocaleString(isEn ? "en-US" : "vi-VN", {
                      maximumFractionDigits: Number(rateData.rate) < 1 ? 8 : 4,
                    })}{" "}
                    <span className="text-sm font-medium text-ink-secondary">
                      {rateData.target_currency}
                    </span>
                  </p>
                </div>

                <Badge variant="brand">{t("accounts.fxSource", { source: rateData.source })}</Badge>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border-soft pt-3.5 text-xs text-ink-secondary sm:grid-cols-2">
                <div>
                  {t("accounts.fxEffectiveDate")}{" "}
                  <strong className="font-semibold text-ink-primary tabular-nums">
                    {formatDate(rateData.rate_date)}
                  </strong>
                </div>
                <div className="sm:text-right">
                  {t("accounts.fxUpdatedAt")}{" "}
                  <strong className="font-semibold text-ink-primary tabular-nums">
                    {formatDateTime(rateData.fetched_at)}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <div className="mt-5 flex justify-end border-t border-border-soft pt-4">
        <Button variant="secondary" onClick={onClose}>
          {t("common.close")}
        </Button>
      </div>
    </Modal>
  );
}
