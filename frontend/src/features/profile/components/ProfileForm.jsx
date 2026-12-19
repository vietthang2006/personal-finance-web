import { useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { Button, FormError, Input, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { SUPPORTED_CURRENCIES } from "@/shared/lib/currencies";
import { useAuth } from "@/features/auth";
import { useUpdateProfile } from "../hooks";

export default function ProfileForm() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";
  const update = useUpdateProfile();
  const [form, setForm] = useState({
    full_name: user.full_name ?? "",
    default_currency: user.default_currency ?? "VND",
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [currencyError, setCurrencyError] = useState("");

  const onChange = (e) => {
    setSaved(false);
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  function handleSubmit(e) {
    e.preventDefault();
    setSaved(false);
    setError("");
    setCurrencyError("");

    update.mutate(
      {
        full_name: form.full_name.trim() || undefined,
        default_currency: form.default_currency,
      },
      {
        onSuccess: () => setSaved(true),
        onError: (err) => {
          if (err.details?.default_currency) {
            setCurrencyError(err.details.default_currency);
          } else if (err.status === 422) {
            setCurrencyError(
              isEn ? "This currency code is not supported" : "Mã tiền tệ này chưa được hỗ trợ"
            );
          } else {
            setError(err.message);
          }
        },
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-5">
        <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
          {isEn ? "Personal Information" : "Thông tin cá nhân"}
        </h2>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {isEn
            ? "Update your display name and default reporting currency."
            : "Cập nhật tên hiển thị và đơn vị tiền tệ quy đổi mặc định."}
        </p>
      </div>

      <FormError message={error} />

      {saved && (
        <p className="mb-4 flex items-center gap-2 rounded-[10px] border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{isEn ? "Changes saved." : "Đã lưu thay đổi."}</span>
        </p>
      )}

      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Input
          label={isEn ? "Email (Read-only)" : "Email (Chỉ đọc)"}
          value={user.email}
          className="bg-surface-subtle text-ink-secondary"
          disabled
          readOnly
        />
        <Input
          label={isEn ? "Username (Read-only)" : "Tên đăng nhập (Chỉ đọc)"}
          value={user.username}
          className="bg-surface-subtle text-ink-secondary"
          disabled
          readOnly
        />
      </div>

      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Input
          label={isEn ? "Full name" : "Họ tên"}
          name="full_name"
          className="bg-shell"
          value={form.full_name}
          onChange={onChange}
        />

        <Select
          id="default_currency"
          name="default_currency"
          label={isEn ? "Default currency" : "Tiền tệ mặc định"}
          containerClassName="mb-4"
          className="bg-shell"
          value={form.default_currency}
          onChange={onChange}
          error={currencyError}
        >
          {SUPPORTED_CURRENCIES.map((currency) => (
            <option key={currency.code} value={currency.code}>
              {currency.label}
            </option>
          ))}
        </Select>
      </div>

      {form.default_currency !== (user.default_currency ?? "VND") && (
        <div
          role="note"
          className="mb-4 flex items-start gap-2.5 rounded-[10px] border border-warning-border bg-warning-bg px-3.5 py-2.5 text-xs leading-relaxed text-warning"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
          <span>
            {isEn
              ? "Changing your default currency recalculates aggregated dashboard and budget totals using the latest FX rates. Original wallet currencies and recorded transaction amounts remain unchanged."
              : "Đổi tiền tệ mặc định sẽ quy đổi lại các chỉ số tổng hợp trên Tổng quan và Ngân sách theo tỷ giá mới nhất. Số dư và tiền tệ gốc của từng ví cũng như giao dịch đã ghi sẽ không bị thay đổi."}
          </span>
        </div>
      )}

      <div className="mt-2 flex justify-end">
        <Button type="submit" loading={update.isPending}>
          {isEn ? "Save changes" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
