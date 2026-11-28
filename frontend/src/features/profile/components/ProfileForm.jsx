import { useState } from "react";
import { Button, FormError, Input, Select } from "@/shared/components";
import { useAuth } from "@/features/auth";
import { useUpdateProfile } from "../hooks";

// Danh sách tiền tệ hợp lệ khớp với database backend
const SUPPORTED_CURRENCIES = [
  { code: "VND", symbol: "₫", label: "VND - Vietnamese Dong (₫)" },
  { code: "USD", symbol: "$", label: "USD - US Dollar ($)" },
  { code: "EUR", symbol: "€", label: "EUR - Euro (€)" },
  { code: "GBP", symbol: "£", label: "GBP - British Pound (£)" },
];

export default function ProfileForm() {
  const { user } = useAuth();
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
            setCurrencyError("Mã tiền tệ này chưa được hỗ trợ");
          } else {
            setError(err.message);
          }
        },
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-5 border-b border-border pb-3">
        <h2 className="text-base font-semibold tracking-tight text-ink-primary">
          Thông tin cá nhân
        </h2>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Cập nhật tên hiển thị và đơn vị tiền tệ quy đổi mặc định.
        </p>
      </div>

      <FormError message={error} />

      {saved && (
        <p className="mb-4 rounded-lg border border-income-border bg-income-soft px-3 py-2.5 text-xs font-medium text-income">
          Đã lưu thay đổi.
        </p>
      )}

      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Input label="Email" value={user.email} disabled readOnly />
        <Input label="Tên đăng nhập" value={user.username} disabled readOnly />
      </div>

      <Input
        label="Họ tên"
        name="full_name"
        value={form.full_name}
        onChange={onChange}
      />

      <Select
        id="default_currency"
        name="default_currency"
        label="Tiền tệ mặc định"
        containerClassName="mb-5"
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

      <div className="flex justify-end">
        <Button type="submit" loading={update.isPending}>
          Lưu thay đổi
        </Button>
      </div>
    </form>
  );
}
