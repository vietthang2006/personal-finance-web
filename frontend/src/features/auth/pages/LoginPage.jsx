import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button, FormError, Input } from "@/shared/components";
import { useAuth } from "../authContext";
import { loginErrorMessage } from "../errorMessages";

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      // Thành công: GuestRoute tự chuyển sang trang cần vào
    } catch (err) {
      setError(loginErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-5">
        <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
          Đăng nhập
        </h2>
        <p className="mt-1 text-xs text-ink-secondary">
          Đăng nhập để tiếp tục quản lý tài khoản và giao dịch của bạn.
        </p>
      </div>

      {location.state?.resetDone && (
        <p className="mb-4 rounded-lg border border-income-border bg-income-soft px-3 py-2.5 text-xs font-medium text-income">
          Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.
        </p>
      )}
      <FormError message={error} />

      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="ban@example.com"
        value={form.email}
        onChange={onChange}
        required
      />
      <Input
        label="Mật khẩu"
        name="password"
        type="password"
        maxLength={72}
        autoComplete="current-password"
        value={form.password}
        onChange={onChange}
        required
      />

      <div className="-mt-1.5 mb-5 text-right text-xs">
        <Link
          to="/forgot-password"
          className="font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Quên mật khẩu?
        </Link>
      </div>

      <Button type="submit" block loading={submitting}>
        Đăng nhập
      </Button>

      <p className="mt-5 border-t border-border pt-4 text-center text-xs text-ink-secondary">
        Chưa có tài khoản?{" "}
        <Link
          to="/register"
          className="font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Đăng ký
        </Link>
      </p>
    </form>
  );
}
