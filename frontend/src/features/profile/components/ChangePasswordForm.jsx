import { useState } from "react";
import { Check } from "lucide-react";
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
          if (err.status === 400) setErrors({ old_password: "Mật khẩu hiện tại không đúng" });
          else if (err.details?.new_password) setErrors({ new_password: err.details.new_password });
          else setFormError(err.message);
        },
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-5">
        <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
          Đổi mật khẩu
        </h2>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          Sử dụng mật khẩu mạnh để bảo vệ tài khoản của bạn.
        </p>
      </div>

      <FormError message={formError} />
      {done && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>Đã đổi mật khẩu.</span>
        </p>
      )}

      <Input
        label="Mật khẩu hiện tại"
        name="old_password"
        type="password"
        autoComplete="current-password"
        className="bg-shell"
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
          className="bg-shell"
          value={form.new_password}
          onChange={onChange}
          error={errors.new_password}
        />
        <Input
          label="Nhập lại mật khẩu mới"
          name="confirm"
          type="password"
          autoComplete="new-password"
          className="bg-shell"
          value={form.confirm}
          onChange={onChange}
          error={errors.confirm}
        />
      </div>

      <div className="mt-2 flex justify-end">
        <Button type="submit" loading={change.isPending}>
          Đổi mật khẩu
        </Button>
      </div>
    </form>
  );
}
