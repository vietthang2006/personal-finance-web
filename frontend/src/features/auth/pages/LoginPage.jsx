import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check } from "lucide-react";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import { useAuth } from "../authContext";
import { loginErrorMessage } from "../errorMessages";

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isCoolingDown, cooldownMessage, startFromError } = useRateLimitCountdown();

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    if (isCoolingDown) return;
    setError("");
    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
    } catch (err) {
      if (!startFromError(err)) {
        setError(loginErrorMessage(err));
      }
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-[-0.015em] text-ink-primary">
          Đăng nhập
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          Đăng nhập để tiếp tục quản lý ví, giao dịch và ngân sách của bạn.
        </p>
      </div>

      {location.state?.resetDone && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-income-bg px-4 py-3 text-xs font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.</span>
        </p>
      )}
      {location.state?.passwordChanged && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-income-bg px-4 py-3 text-xs font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>Đã đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.</span>
        </p>
      )}

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={error} />

      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        spellCheck={false}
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

      <div className="-mt-1 mb-6 text-right text-xs">
        <Link
          to="/forgot-password"
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          Quên mật khẩu?
        </Link>
      </div>

      <Button type="submit" block loading={submitting} disabled={isCoolingDown}>
        Đăng nhập
      </Button>

      <p className="mt-6 border-t border-border-soft pt-5 text-center text-[13px] text-ink-secondary">
        Chưa có tài khoản?{" "}
        <Link
          to="/register"
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          Đăng ký ngay
        </Link>
      </p>
    </form>
  );
}
