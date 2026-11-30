import { useState } from "react";
import { Check } from "lucide-react";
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
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{isEn ? "Changes saved." : "Đã lưu thay đổi."}</span>
        </p>
      )}

      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Input label="Email" value={user.email} className="bg-shell" disabled readOnly />
        <Input
          label={isEn ? "Username" : "Tên đăng nhập"}
          value={user.username}
          className="bg-shell"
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

      <div className="mt-2 flex justify-end">
        <Button type="submit" loading={update.isPending}>
          {isEn ? "Save changes" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
