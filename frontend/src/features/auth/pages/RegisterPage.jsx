import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import { getCurrentLang, useI18n } from "@/shared/i18n/i18nContext";
import {
  EMAIL_RE,
  USERNAME_RE,
  passwordError,
  translatePasswordServerError,
} from "@/shared/lib/validators";
import { useAuth } from "../authContext";
import GoogleSignInButton from "../components/GoogleSignInButton";
import PasswordField from "../components/PasswordField";
import PasswordRequirements from "../components/PasswordRequirements";
import { googleLoginErrorMessage, registerErrorMessage } from "../errorMessages";

function validate(f) {
  const isEn = getCurrentLang() === "en";
  const errors = {};
  if (f.full_name.trim().length > 150) {
    errors.full_name = isEn ? "Full name must be at most 150 characters" : "Họ tên tối đa 150 ký tự";
  }
  if (!USERNAME_RE.test(f.username.trim())) {
    errors.username = isEn
      ? "3–50 characters (letters, digits, _, ., -) with at least one letter or digit"
      : "3–50 ký tự (chữ, số, _, ., -) và phải có ít nhất 1 chữ cái hoặc số";
  }
  if (!EMAIL_RE.test(f.email.trim())) {
    errors.email = isEn ? "Invalid email address" : "Email không hợp lệ";
  }
  const pe = passwordError(f.password, {
    email: f.email,
    username: f.username,
  });
  if (pe) errors.password = pe;
  if (f.confirm !== f.password) {
    errors.confirm = isEn ? "Passwords do not match" : "Mật khẩu xác nhận không khớp";
  }
  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const { t } = useI18n();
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
        <h2 className="font-display text-3xl font-bold tracking-[-0.01em] text-ink-primary">
          {t("auth.registerTitle")}
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          {t("auth.registerSubtitle")}
        </p>
      </div>

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={formError} />

      <Input
        label={`${t("auth.fullName")} (${t("common.optional")})`}
        name="full_name"
        autoComplete="name"
        placeholder={t("auth.fullNamePlaceholder")}
        value={form.full_name}
        onChange={onChange}
        error={errors.full_name}
      />
      <Input
        label={t("auth.username")}
        name="username"
        autoComplete="username"
        spellCheck={false}
        placeholder={t("auth.usernamePlaceholder")}
        value={form.username}
        onChange={onChange}
        error={errors.username}
      />
      <Input
        label={t("auth.email")}
        name="email"
        type="email"
        autoComplete="email"
        spellCheck={false}
        placeholder={t("auth.emailPlaceholder")}
        value={form.email}
        onChange={onChange}
        error={errors.email}
      />
      <PasswordField
        label={t("auth.password")}
        name="password"
        maxLength={72}
        autoComplete="new-password"
        placeholder={t("auth.passwordHint")}
        value={form.password}
        onChange={onChange}
        error={errors.password}
      />
      <PasswordRequirements password={form.password} />
      <PasswordField
        label={t("auth.confirmPassword")}
        name="confirm"
        maxLength={72}
        autoComplete="new-password"
        value={form.confirm}
        onChange={onChange}
        hint={
          form.confirm && form.confirm === form.password
            ? getCurrentLang() === "en"
              ? "Passwords match"
              : "Mật khẩu khớp"
            : undefined
        }
        error={errors.confirm}
      />

      <Button
        type="submit"
        block
        loading={submitting}
        disabled={isCoolingDown}
        className="mt-2"
      >
        {t("auth.registerButton")}
      </Button>

      <GoogleSignInButton
        text="signup_with"
        disabled={submitting || isCoolingDown}
        onError={(err) => {
          setFormError("");
          if (!startFromError(err)) {
            setFormError(googleLoginErrorMessage(err));
          }
        }}
      />

      <p className="mt-6 border-t border-border-soft pt-5 text-center text-[13px] text-ink-secondary">
        {t("auth.hasAccount")}{" "}
        <Link
          to="/login"
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        >
          {t("auth.loginNow")}
        </Link>
      </p>
    </form>
  );
}
