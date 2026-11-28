import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, FormError, Input } from "@/shared/components";
import * as authApi from "../api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res?.message ?? "Nếu email hợp lệ, hướng dẫn đã được gửi.");
    } catch (err) {
      setError(err.code === "NETWORK_ERROR" ? "Không kết nối được máy chủ" : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (message) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg border border-income-border bg-income-soft px-3 py-2.5 text-xs font-medium text-income">
          {message}
        </p>
        <div className="text-center">
          <Link
            to="/login"
            className="text-xs font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-5">
        <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
          Quên mật khẩu
        </h2>
        <p className="mt-1 text-xs text-ink-secondary">
          Nhập email của bạn, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.
        </p>
      </div>

      <FormError message={error} />
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="ban@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <Button type="submit" block loading={submitting}>
        Gửi hướng dẫn
      </Button>
      <p className="mt-5 border-t border-border pt-4 text-center text-xs">
        <Link
          to="/login"
          className="font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Quay lại đăng nhập
        </Link>
      </p>
    </form>
  );
}
