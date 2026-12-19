import { useMemo, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { useLatestExchangeRate } from "@/features/accounts";
import { Button, FormError, Input, Modal, MoneyInput, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { todayISODate, TRANSFER_PURPOSES } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import { useCreateTransfer } from "../hooks";

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function TransferFormModal({ accounts = [], onClose }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const [idempotencyKey] = useState(makeIdempotencyKey);
  const [form, setForm] = useState(() => ({
    from_account_id: activeAccounts[0]?.id ?? "",
    to_account_id: activeAccounts[1]?.id ?? "",
    amount: "",
    to_amount: "",
    exchange_rate: "",
    transaction_date: todayISODate(),
    purpose: "normal",
    description: "",
  }));

  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const createMutation = useCreateTransfer();

  const fromAcc = activeAccounts.find((a) => a.id === form.from_account_id);
  const toAcc = activeAccounts.find((a) => a.id === form.to_account_id);
  const isCrossCurrency = Boolean(
    fromAcc && toAcc && fromAcc.currency_code !== toAcc.currency_code
  );

  const fxLookupParams = useMemo(() => {
    if (!isCrossCurrency) return null;
    if (toAcc.currency_code === "VND") {
      return { baseCurrency: fromAcc.currency_code, targetCurrency: "VND" };
    }
    if (fromAcc.currency_code === "VND") {
      return { baseCurrency: toAcc.currency_code, targetCurrency: "VND" };
    }
    return {
      baseCurrency: fromAcc.currency_code,
      targetCurrency: toAcc.currency_code,
    };
  }, [isCrossCurrency, fromAcc, toAcc]);

  const { data: vcbRate } = useLatestExchangeRate(fxLookupParams, isCrossCurrency);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");
  }

  function validate() {
    const errs = {};
    if (!form.from_account_id) {
      errs.from_account_id = isEn
        ? "Please select a source wallet"
        : "Vui lòng chọn ví nguồn";
    }
    if (!form.to_account_id) {
      errs.to_account_id = isEn
        ? "Please select a destination wallet"
        : "Vui lòng chọn ví đích";
    }
    if (
      form.from_account_id &&
      form.to_account_id &&
      form.from_account_id === form.to_account_id
    ) {
      errs.to_account_id = isEn
        ? "Source and destination wallets must be different"
        : "Ví nguồn và ví đích phải khác nhau";
    }

    const amt = Number(form.amount);
    if (!form.amount || Number.isNaN(amt) || amt <= 0) {
      errs.amount = isEn
        ? "Transfer amount must be greater than 0"
        : "Số tiền chuyển phải lớn hơn 0";
    }

    if (isCrossCurrency && form.to_amount.trim()) {
      const toAmt = Number(form.to_amount);
      if (Number.isNaN(toAmt) || toAmt <= 0) {
        errs.to_amount = isEn
          ? "Received amount must be greater than 0"
          : "Số tiền nhận phải lớn hơn 0";
      }
    }

    if (isCrossCurrency && form.exchange_rate.trim()) {
      const rate = Number(form.exchange_rate);
      if (Number.isNaN(rate) || rate <= 0) {
        errs.exchange_rate = isEn
          ? "Exchange rate must be greater than 0"
          : "Tỷ giá phải lớn hơn 0";
      }
    }

    if (!form.transaction_date) {
      errs.transaction_date = isEn
        ? "Please select a transfer date"
        : "Vui lòng chọn ngày chuyển khoản";
    } else if (form.transaction_date > todayISODate()) {
      errs.transaction_date = isEn
        ? "Transfer date cannot be in the future"
        : "Ngày chuyển khoản không được ở tương lai";
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    const payload = {
      from_account_id: form.from_account_id,
      to_account_id: form.to_account_id,
      amount: String(form.amount).trim(),
      transaction_date: form.transaction_date,
      purpose: form.purpose,
      description: form.description.trim() || null,
      idempotency_key: idempotencyKey,
    };
    if (isCrossCurrency && form.to_amount.trim()) {
      payload.to_amount = String(form.to_amount).trim();
    }
    if (isCrossCurrency && form.exchange_rate.trim()) {
      payload.exchange_rate = String(form.exchange_rate).trim();
    }

    createMutation.mutate(payload, {
      onSuccess: () => onClose(),
      onError: (err) => {
        if (err.details && typeof err.details === "object") {
          setFieldErrors((prev) => ({ ...prev, ...err.details }));
        }
        setServerError(transactionErrorMessage(err));
      },
    });
  }

  return (
    <Modal
      title={isEn ? "Transfer between wallets" : "Chuyển tiền giữa hai ví"}
      titleId="transfer-form-title"
      size="md"
      onClose={onClose}
      disableClose={createMutation.isPending}
    >
      <FormError message={serverError} />

      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            id="tr-from"
            name="from_account_id"
            label={isEn ? "From wallet *" : "Từ ví *"}
            value={form.from_account_id}
            onChange={onChange}
            error={fieldErrors.from_account_id}
          >
            <option value="">
              {isEn ? "-- Select source wallet --" : "-- Chọn ví nguồn --"}
            </option>
            {activeAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({formatMoney(acc.current_balance, acc.currency_code)})
              </option>
            ))}
          </Select>

          <Select
            id="tr-to"
            name="to_account_id"
            label={isEn ? "To wallet *" : "Đến ví *"}
            value={form.to_account_id}
            onChange={onChange}
            error={fieldErrors.to_account_id}
          >
            <option value="">
              {isEn ? "-- Select destination wallet --" : "-- Chọn ví đích --"}
            </option>
            {activeAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({formatMoney(acc.current_balance, acc.currency_code)})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MoneyInput
            label={
              isEn
                ? `Amount sent${fromAcc ? ` (${fromAcc.currency_code})` : ""} *`
                : `Số tiền gửi${fromAcc ? ` (${fromAcc.currency_code})` : ""} *`
            }
            name="amount"
            currency={fromAcc?.currency_code ?? "VND"}
            value={form.amount}
            onChange={onChange}
            error={fieldErrors.amount}
          />
          <Input
            label={isEn ? "Transfer date *" : "Ngày chuyển *"}
            name="transaction_date"
            type="date"
            max={todayISODate()}
            value={form.transaction_date}
            onChange={onChange}
            error={fieldErrors.transaction_date}
          />
        </div>

        {isCrossCurrency && (
          <div className="mb-4 space-y-3 rounded-[10px] border border-brand-border bg-brand-50 p-4">
            <div className="flex items-start gap-2.5 text-xs text-brand-700">
              <ArrowRightLeft className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {isEn
                    ? `Cross-currency transfer (${fromAcc.currency_code} → ${toAcc.currency_code})`
                    : `Chuyển khoản khác tiền tệ (${fromAcc.currency_code} → ${toAcc.currency_code})`}
                </p>
                {vcbRate ? (
                  <p className="mt-0.5 text-ink-secondary">
                    {isEn ? "VCB reference:" : "Tham khảo VCB:"} 1{" "}
                    {vcbRate.base_currency} ={" "}
                    <strong className="font-semibold text-ink-primary tabular-nums">
                      {Number(vcbRate.rate).toLocaleString(isEn ? "en-US" : "vi-VN")}{" "}
                      {vcbRate.target_currency}
                    </strong>
                  </p>
                ) : (
                  <p className="mt-0.5 text-ink-secondary">
                    {isEn
                      ? "Enter one of the fields below, or leave blank if rates are synced."
                      : "Nhập một trong hai ô bên dưới hoặc để trống nếu đã đồng bộ tỷ giá."}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <MoneyInput
                compact
                label={
                  isEn
                    ? `Amount received (${toAcc.currency_code})`
                    : `Số tiền ví đích nhận (${toAcc.currency_code})`
                }
                name="to_amount"
                currency={toAcc.currency_code}
                placeholder={
                  isEn ? "Auto-calculated if blank" : "Tự tính nếu để trống"
                }
                containerClassName="mb-0"
                className="bg-surface-1"
                value={form.to_amount}
                onChange={onChange}
                error={fieldErrors.to_amount}
              />
              <Input
                label={
                  isEn ? "Exchange rate (optional)" : "Tỷ giá quy đổi (tùy chọn)"
                }
                name="exchange_rate"
                type="number"
                min="0.000001"
                step="any"
                placeholder={isEn ? "e.g. 25400" : "Ví dụ: 25400"}
                containerClassName="mb-0"
                className="bg-shell"
                value={form.exchange_rate}
                onChange={onChange}
                error={fieldErrors.exchange_rate}
              />
            </div>
          </div>
        )}

        <Select
          id="tr-purpose"
          name="purpose"
          label={isEn ? "Purpose" : "Mục đích"}
          containerClassName="mb-4"
          value={form.purpose}
          onChange={onChange}
        >
          {TRANSFER_PURPOSES.map((p) => (
            <option key={p.value} value={p.value}>
              {isEn
                ? p.value === "card_payment"
                  ? "Credit card payment"
                  : "Standard transfer"
                : p.label}
            </option>
          ))}
        </Select>

        <Input
          label={isEn ? "Notes (optional)" : "Ghi chú (tùy chọn)"}
          name="description"
          placeholder={
            isEn
              ? "e.g. Card top-up, savings transfer…"
              : "Ví dụ: Nạp tiền vào thẻ, chuyển tiết kiệm…"
          }
          value={form.description}
          onChange={onChange}
        />

        <p className="mb-4 rounded-[10px] border border-border-soft bg-surface px-4 py-3 text-xs leading-relaxed text-ink-secondary">
          {isEn
            ? "Note: Transfers are immutable (cannot be edited or deleted once created)."
            : "Lưu ý: Giao dịch chuyển khoản mang tính bất biến (không thể sửa hoặc xóa sau khi tạo)."}
        </p>

        <div className="flex justify-end gap-2.5 border-t border-border-soft pt-4">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={createMutation.isPending}
          >
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button type="submit" loading={createMutation.isPending}>
            {isEn ? "Confirm transfer" : "Xác nhận chuyển"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
