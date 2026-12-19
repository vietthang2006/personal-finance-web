import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check } from "lucide-react";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useAuth } from "../authContext";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { googleLoginErrorMessage, loginErrorMessage } from "../errorMessages";

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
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
        <h2 className="font-display text-3xl font-bold tracking-[-0.01em] text-ink-primary">
          {t("auth.loginTitle")}
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          {t("auth.loginSubtitle")}
        </p>
      </div>

      {location.state?.resetDone && (
        <p className="mb-4 flex items-center gap-2 rounded-none border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-xs font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{t("auth.resetDoneNotice")}</span>
        </p>
      )}
      {location.state?.passwordChanged && (
        <p className="mb-4 flex items-center gap-2 rounded-none border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-xs font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{t("auth.passwordChangedNotice")}</span>
        </p>
      )}

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={error} />

      <Input
        label={t("auth.emailOrUsername")}
        name="email"
        type="text"
        autoComplete="username"
        spellCheck={false}
        placeholder={t("auth.emailOrUsernamePlaceholder")}
        value={form.email}
        onChange={onChange}
        required
      />
      <Input
        label={t("auth.password")}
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
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        >
          {t("auth.forgotPasswordLink")}
        </Link>
      </div>

      <Button type="submit" block loading={submitting} disabled={isCoolingDown}>
        {t("auth.loginButton")}
      </Button>

      <GoogleSignInButton
        text="continue_with"
        disabled={submitting || isCoolingDown}
        onError={(err) => {
          setError("");
          if (!startFromError(err)) {
            setError(googleLoginErrorMessage(err));
          }
        }}
      />

      <p className="mt-6 border-t border-border-soft pt-5 text-center text-[13px] text-ink-secondary">
        {t("auth.noAccount")}{" "}
        <Link
          to="/register"
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        >
          {t("auth.registerNow")}
        </Link>
      </p>
    </form>
  );
}
