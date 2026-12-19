import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check, Clock } from "lucide-react";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import {
  formatCooldownDuration,
  useRateLimitCountdown,
} from "@/shared/hooks/useRateLimitCountdown";
import { useI18n } from "@/shared/i18n/i18nContext";
import * as authApi from "../api";
import { useAuth } from "../authContext";
import { forgotPasswordErrorMessage } from "../errorMessages";

const RESEND_COOLDOWN_SECONDS = 120;

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const initialEmail = location.state?.email || "";
  const fromOAuthProfile = Boolean(location.state?.fromOAuthProfile);

  const [email, setEmail] = useState(initialEmail);
  const [sentEmail, setSentEmail] = useState("");
  const [resendSecondsLeft, setResendSecondsLeft] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isCoolingDown, cooldownMessage, startFromError } = useRateLimitCountdown();

  useEffect(() => {
    if (resendSecondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSecondsLeft]);

  async function requestReset(targetEmail) {
    if (isCoolingDown || resendSecondsLeft > 0) return;
    setError("");
    setSubmitting(true);
    try {
      await authApi.forgotPassword(targetEmail);
      setSentEmail(targetEmail);
      setResendSecondsLeft(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      if (!startFromError(err)) {
        setError(forgotPasswordErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned) return;
    await requestReset(cleaned);
  }

  if (sentEmail) {
    const canResend = resendSecondsLeft === 0 && !isCoolingDown;
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-[10px] border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3.5 text-[13px] font-medium text-income">
          <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{t("auth.forgotSent")}</span>
        </div>

        <RateLimitBanner message={cooldownMessage} />
        <FormError message={error} />

        <div className="rounded-[10px] border border-border-soft bg-surface px-4 py-3 text-xs text-ink-muted">
          <div className="flex items-center gap-2 font-medium text-ink-secondary">
            <Clock className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>
              {resendSecondsLeft > 0
                ? t("auth.forgotCooldownActive", {
                    duration: formatCooldownDuration(resendSecondsLeft),
                  })
                : t("auth.forgotCooldownReady")}
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          block
          loading={submitting}
          disabled={!canResend}
          onClick={() => requestReset(sentEmail)}
        >
          {resendSecondsLeft > 0
            ? t("auth.forgotResendIn", {
                duration: formatCooldownDuration(resendSecondsLeft),
              })
            : t("auth.forgotResendButton")}
        </Button>

        <div className="flex items-center justify-center gap-4 text-center">
          <Link
            to={isAuthenticated ? "/profile" : "/login"}
            className="text-[13px] font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            {isAuthenticated ? t("auth.backToProfile") : t("auth.backToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-6">
        <h2 className="font-display text-3xl font-bold tracking-[-0.01em] text-ink-primary">
          {fromOAuthProfile ? t("auth.setPasswordTitle") : t("auth.forgotTitle")}
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          {fromOAuthProfile ? t("auth.setPasswordSubtitle") : t("auth.forgotSubtitle")}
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
      <p className="mb-4 text-xs text-ink-muted">
        {t("auth.forgotCooldownHint")}
      </p>
      <Button type="submit" block loading={submitting} disabled={isCoolingDown}>
        {t("auth.forgotButton")}
      </Button>
      <p className="mt-6 border-t border-border-soft pt-5 text-center text-[13px]">
        <Link
          to={isAuthenticated ? "/profile" : "/login"}
          className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        >
          {isAuthenticated ? t("auth.backToProfile") : t("auth.backToLogin")}
        </Link>
      </p>
    </form>
  );
}
