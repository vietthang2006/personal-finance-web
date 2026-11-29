import { useState } from "react";
import { Info, RefreshCw } from "lucide-react";
import { useAuth } from "@/features/auth";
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
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { RATE_TYPES, SUPPORTED_CURRENCIES } from "../constants";
import { accountErrorMessage } from "../errorMessages";
import { useLatestExchangeRate, useSyncExchangeRates } from "../hooks";

const FOREIGN_CURRENCIES = SUPPORTED_CURRENCIES.filter((c) => c.code !== "VND");

export default function ExchangeRateModal({ onClose }) {
  const { user } = useAuth();
  const isAdmin = Array.isArray(user?.roles) && user.roles.includes("admin");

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
    if (!isAdmin) return;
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
      title={isAdmin ? "Tỷ giá ngoại tệ & Đồng bộ VCB" : "Tra cứu tỷ giá ngoại tệ VCB"}
      subtitle={
        isAdmin
          ? "Tra cứu tỷ giá quy đổi và cập nhật trực tiếp từ Vietcombank"
          : "Tra cứu tỷ giá quy đổi từ Vietcombank đang áp dụng trên hệ thống"
      }
      titleId="exchange-rate-modal-title"
      size="lg"
      onClose={onClose}
      disableClose={syncMutation.isPending}
    >
      {isAdmin ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-primary">
              Đồng bộ tỷ giá Vietcombank (VCB)
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
              Cập nhật tỷ giá ngoại tệ sang VND và tính lại tổng tài sản ròng cho hệ thống.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            loading={syncMutation.isPending}
            onClick={handleSync}
          >
            <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Đồng bộ ngay</span>
          </Button>
        </div>
      ) : (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-brand-50 px-4 py-3 text-xs leading-relaxed text-ink-secondary">
          <Info className="mt-0.5 size-4 shrink-0 text-brand-700" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Dữ liệu tỷ giá Vietcombank (VCB) được cập nhật bởi quản trị viên hệ thống.
          </span>
        </div>
      )}

      <FormError message={syncError} />

      {syncResult && (
        <div className="mb-4 rounded-2xl bg-income-bg px-4 py-3 text-xs font-medium text-income">
          {syncResult.inserted > 0
            ? `Đã cập nhật thêm ${syncResult.inserted} bản ghi tỷ giá mới từ ${syncResult.source}.`
            : "Tỷ giá đã ở trạng thái mới nhất (không có biến động mới hoặc vừa đồng bộ gần đây)."}
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Select
          id="fx-base"
          label="Đồng tiền gốc"
          size="sm"
          value={baseCurrency}
          onChange={(e) => setBaseCurrency(e.target.value)}
        >
          {FOREIGN_CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </Select>

        <Select
          id="fx-target"
          label="Quy đổi sang"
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
          label="Loại tỷ giá"
          size="sm"
          value={rateType}
          onChange={(e) => setRateType(e.target.value)}
        >
          {RATE_TYPES.map((rt) => (
            <option key={rt.value} value={rt.value}>
              {rt.label}
            </option>
          ))}
        </Select>
      </div>

      {baseCurrency === targetCurrency ? (
        <EmptyState text="Vui lòng chọn hai đồng tiền khác nhau để tra cứu tỷ giá." />
      ) : (
        <>
          {isLoading && <Spinner label="Đang tra cứu tỷ giá…" />}

          {isError && error?.status === 404 && (
            <EmptyState
              text={`Chưa có dữ liệu tỷ giá ${baseCurrency} → ${targetCurrency} trong hệ thống.`}
              action={
                isAdmin &&
                targetCurrency === "VND" && (
                  <Button
                    size="sm"
                    loading={syncMutation.isPending}
                    onClick={handleSync}
                  >
                    Đồng bộ từ VCB
                  </Button>
                )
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
            <div className="rounded-2xl bg-surface p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-ink-secondary">
                    1 {rateData.base_currency} quy đổi sang {rateData.target_currency}
                  </p>
                  <p className="mt-1.5 text-[28px] font-semibold tracking-[-0.02em] text-ink-primary tabular-nums">
                    {Number(rateData.rate).toLocaleString("vi-VN", {
                      maximumFractionDigits: 4,
                    })}{" "}
                    <span className="text-sm font-medium text-ink-secondary">
                      {rateData.target_currency}
                    </span>
                  </p>
                </div>

                <Badge variant="brand">Nguồn: {rateData.source}</Badge>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border-soft pt-3.5 text-xs text-ink-secondary sm:grid-cols-2">
                <div>
                  Ngày áp dụng:{" "}
                  <strong className="font-semibold text-ink-primary tabular-nums">
                    {formatDate(rateData.rate_date)}
                  </strong>
                </div>
                <div className="sm:text-right">
                  Cập nhật lúc:{" "}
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
          Đóng
        </Button>
      </div>
    </Modal>
  );
}
