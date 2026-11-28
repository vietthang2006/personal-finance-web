import { useState } from "react";
import { Button, FormError, Input } from "@/shared/components";
import { passwordError } from "@/shared/lib/validators";
import { useChangePassword } from "../hooks";

const EMPTY = { old_password: "", new_password: "", confirm: "" };

export default function ChangePasswordForm() {
  const change = useChangePassword();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);

  const onChange = (e) => {
    setDone(false);
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  function handleSubmit(e) {
    e.preventDefault();
    setDone(false);
    setFormError("");

    const found = {};
    if (!form.old_password) found.old_password = "Vui lòng nhập mật khẩu hiện tại";
    const pe = passwordError(form.new_password);
    if (pe) found.new_password = pe;
    if (form.confirm !== form.new_password) found.confirm = "Mật khẩu xác nhận không khớp";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    change.mutate(
      { old_password: form.old_password, new_password: form.new_password },
      {
        onSuccess: () => {
          setDone(true);
          setForm(EMPTY);
        },
        onError: (err) => {
          // Backend: 400 chỉ xảy ra khi sai mật khẩu hiện tại (InvalidPasswordError)
          if (err.status === 400) setErrors({ old_password: "Mật khẩu hiện tại không đúng" });
          else if (err.details?.new_password) setErrors({ new_password: err.details.new_password });
          else setFormError(err.message);
        },
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-5 border-b border-border pb-3">
        <h2 className="text-base font-semibold tracking-tight text-ink-primary">
          Đổi mật khẩu
        </h2>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Sử dụng mật khẩu mạnh để bảo vệ tài khoản của bạn.
        </p>
      </div>

      <FormError message={formError} />
      {done && (
        <p className="mb-4 rounded-lg border border-income-border bg-income-soft px-3 py-2.5 text-xs font-medium text-income">
          Đã đổi mật khẩu.
        </p>
      )}

      <Input
        label="Mật khẩu hiện tại"
        name="old_password"
        type="password"
        autoComplete="current-password"
        value={form.old_password}
        onChange={onChange}
        error={errors.old_password}
      />
      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Input
          label="Mật khẩu mới"
          name="new_password"
          type="password"
          autoComplete="new-password"
          value={form.new_password}
          onChange={onChange}
          error={errors.new_password}
        />
        <Input
          label="Nhập lại mật khẩu mới"
          name="confirm"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={onChange}
          error={errors.confirm}
        />
      </div>

      <div className="mt-1 flex justify-end">
        <Button type="submit" loading={change.isPending}>
          Đổi mật khẩu
        </Button>
      </div>
    </form>
  );
}
