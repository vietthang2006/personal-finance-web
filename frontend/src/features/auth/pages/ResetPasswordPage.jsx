import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, ErrorState, FormError, Input } from "@/shared/components";
import { passwordError } from "@/shared/lib/validators";
import * as authApi from "../api";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();

  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [expired, setExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!token || expired) {
    return (
      <div className="space-y-5">
        <ErrorState message="Liên kết không hợp lệ hoặc đã hết hạn." />
        <p className="text-center text-[13px]">
          <Link
            to="/forgot-password"
            className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Yêu cầu liên kết mới
          </Link>
        </p>
      </div>
    );
  }

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    const found = {};
    const pe = passwordError(form.password);
    if (pe) found.password = pe;
    if (form.confirm !== form.password) found.confirm = "Mật khẩu xác nhận không khớp";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await authApi.resetPassword(token, form.password);
      navigate("/login", { replace: true, state: { resetDone: true } });
    } catch (err) {
      if (err.status === 401) setExpired(true);
      else setFormError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-[-0.015em] text-ink-primary">
          Đặt lại mật khẩu
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          Thiết lập mật khẩu mới cho tài khoản của bạn.
        </p>
      </div>

      <FormError message={formError} />
      <Input
        label="Mật khẩu mới"
        name="password"
        type="password"
        autoComplete="new-password"
        value={form.password}
        onChange={onChange}
        error={errors.password}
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
      <Button type="submit" block loading={submitting} className="mt-2">
        Đặt lại mật khẩu
      </Button>
    </form>
  );
}
