import { useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import * as authApi from "../api";
import { forgotPasswordErrorMessage } from "../errorMessages";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isCoolingDown, cooldownMessage, startFromError } = useRateLimitCountdown();

  async function handleSubmit(e) {
    e.preventDefault();
    if (isCoolingDown) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res?.message ?? "Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu đã được gửi.");
    } catch (err) {
      if (!startFromError(err)) {
        setError(forgotPasswordErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (message) {
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-2xl bg-income-bg px-4 py-3.5 text-[13px] font-medium text-income">
          <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{message}</span>
        </div>
        <div className="text-center">
          <Link
            to="/login"
            className="text-[13px] font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-[-0.015em] text-ink-primary">
          Quên mật khẩu
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          Nhập email của bạn, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.
        </p>
      </div>

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={error} />
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        spellCheck={false}
        placeholder="ban@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <Button type="submit" block loading={submitting} disabled={isCoolingDown}>
        Gửi hướng dẫn
      </Button>
      <p className="mt-6 border-t border-border-soft pt-5 text-center text-[13px]">
        <Link
          to="/login"
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          Quay lại đăng nhập
        </Link>
      </p>
    </form>
  );
}
