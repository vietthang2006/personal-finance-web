import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import {
  EMAIL_RE,
  USERNAME_RE,
  passwordError,
  translatePasswordServerError,
} from "@/shared/lib/validators";
import { useAuth } from "../authContext";
import { registerErrorMessage } from "../errorMessages";

function validate(f) {
  const errors = {};
  if (f.full_name.trim().length > 150) errors.full_name = "Họ tên tối đa 150 ký tự";
  if (!USERNAME_RE.test(f.username.trim()))
    errors.username = "3–50 ký tự: chữ, số, dấu gạch dưới, chấm hoặc gạch ngang";
  if (!EMAIL_RE.test(f.email.trim())) errors.email = "Email không hợp lệ";
  const pe = passwordError(f.password, {
    email: f.email,
    username: f.username,
  });
  if (pe) errors.password = pe;
  if (f.confirm !== f.password) errors.confirm = "Mật khẩu xác nhận không khớp";
  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isCoolingDown, cooldownMessage, startFromError } = useRateLimitCountdown();

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors((prev) => ({ ...prev, [e.target.name]: "" }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (isCoolingDown) return;
    setFormError("");

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        email: form.email.trim(),
        username: form.username.trim(),
        password: form.password,
        full_name: form.full_name.trim() || undefined,
      });
    } catch (err) {
      if (startFromError(err)) {
        setSubmitting(false);
        return;
      }

      const fieldErrors = {};
      if (err.details && typeof err.details === "object") {
        for (const [key, raw] of Object.entries(err.details)) {
          if (key in form) {
            fieldErrors[key] =
              key === "password"
                ? translatePasswordServerError(raw) || raw
                : raw;
          } else if (key === "body") {
            const pwdMsg = translatePasswordServerError(raw);
            if (pwdMsg) fieldErrors.password = pwdMsg;
          }
        }
      }

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setFormError(registerErrorMessage(err));
      }
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-[-0.015em] text-ink-primary">
          Tạo tài khoản
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          Bắt đầu theo dõi thu chi, ngân sách và mục tiêu tiết kiệm của bạn.
        </p>
      </div>

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={formError} />

      <Input
        label="Họ tên (không bắt buộc)"
        name="full_name"
        autoComplete="name"
        value={form.full_name}
        onChange={onChange}
        error={errors.full_name}
      />
      <Input
        label="Tên đăng nhập"
        name="username"
        autoComplete="username"
        spellCheck={false}
        value={form.username}
        onChange={onChange}
        error={errors.username}
      />
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        spellCheck={false}
        value={form.email}
        onChange={onChange}
        error={errors.email}
      />
      <Input
        label="Mật khẩu"
        name="password"
        type="password"
        maxLength={72}
        autoComplete="new-password"
        placeholder="Tối thiểu 8 ký tự, gồm hoa, thường, số & ký tự đặc biệt…"
        value={form.password}
        onChange={onChange}
        error={errors.password}
      />
      <Input
        label="Nhập lại mật khẩu"
        name="confirm"
        type="password"
        maxLength={72}
        autoComplete="new-password"
        value={form.confirm}
        onChange={onChange}
        error={errors.confirm}
      />

      <Button
        type="submit"
        block
        loading={submitting}
        disabled={isCoolingDown}
        className="mt-2"
      >
        Tạo tài khoản
      </Button>

      <p className="mt-6 border-t border-border-soft pt-5 text-center text-[13px] text-ink-secondary">
        Đã có tài khoản?{" "}
        <Link
          to="/login"
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
