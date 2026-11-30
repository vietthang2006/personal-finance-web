import { useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import { useI18n } from "@/shared/i18n/i18nContext";
import * as authApi from "../api";
import { forgotPasswordErrorMessage } from "../errorMessages";

export default function ForgotPasswordPage() {
  const { t } = useI18n();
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
      await authApi.forgotPassword(email.trim());
      setMessage(t("auth.forgotSent"));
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
            {t("auth.backToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-[-0.015em] text-ink-primary">
          {t("auth.forgotTitle")}
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          {t("auth.forgotSubtitle")}
        </p>
      </div>

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={error} />
      <Input
        label={t("auth.email")}
        type="email"
        autoComplete="email"
        spellCheck={false}
        placeholder={t("auth.emailPlaceholder")}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <Button type="submit" block loading={submitting} disabled={isCoolingDown}>
        {t("auth.forgotButton")}
      </Button>
      <p className="mt-6 border-t border-border-soft pt-5 text-center text-[13px]">
        <Link
          to="/login"
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          {t("auth.backToLogin")}
        </Link>
      </p>
    </form>
  );
}
