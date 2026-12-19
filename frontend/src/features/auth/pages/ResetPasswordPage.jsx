import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Button,
  ErrorState,
  FormError,
  RateLimitBanner,
} from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  passwordError,
  translatePasswordServerError,
} from "@/shared/lib/validators";
import * as authApi from "../api";
import { useAuth } from "../authContext";
import PasswordField from "../components/PasswordField";
import PasswordRequirements from "../components/PasswordRequirements";
import { resetPasswordErrorMessage } from "../errorMessages";

export default function ResetPasswordPage() {
  const { t, lang } = useI18n();
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const { clearSession } = useAuth();

  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [expired, setExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { isCoolingDown, cooldownMessage, startFromError } = useRateLimitCountdown();

  if (!token || expired) {
    return (
      <div className="space-y-5">
        <ErrorState message={t("auth.resetInvalidToken")} />
        <p className="text-center text-[13px]">
          <Link
            to="/forgot-password"
            className="font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            {t("auth.requestNewLink")}
          </Link>
        </p>
      </div>
    );
  }

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors((prev) => ({ ...prev, [e.target.name]: "" }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (isCoolingDown) return;
    setFormError("");

    const found = {};
    const pe = passwordError(form.password);
    if (pe) found.password = pe;
    if (form.confirm !== form.password) {
      found.confirm =
        lang === "en" ? "Passwords do not match" : "Mật khẩu xác nhận không khớp";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await authApi.resetPassword(token, form.password);
      // Backend thu hồi toàn bộ phiên cũ khi đặt lại mật khẩu thành công
      clearSession();
      navigate("/login", { replace: true, state: { resetDone: true } });
    } catch (err) {
      if (startFromError(err)) {
        setSubmitting(false);
        return;
      }
      const pwdRuleMsg =
        translatePasswordServerError(err.details?.new_password) ||
        translatePasswordServerError(err.details?.body) ||
        translatePasswordServerError(err.message);

      if (pwdRuleMsg) {
        setErrors({ password: pwdRuleMsg });
      } else if (err.status === 401) {
        setExpired(true);
      } else {
        setFormError(resetPasswordErrorMessage(err));
      }
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-6">
        <h2 className="font-display text-3xl font-bold tracking-[-0.01em] text-ink-primary">
          {t("auth.resetTitle")}
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          {t("auth.resetSubtitle")}
        </p>
      </div>

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={formError} />
      <PasswordField
        label={t("auth.newPassword")}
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
        label={t("auth.confirmNewPassword")}
        name="confirm"
        maxLength={72}
        autoComplete="new-password"
        value={form.confirm}
        onChange={onChange}
        hint={
          form.confirm && form.confirm === form.password
            ? lang === "en"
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
        {t("auth.resetButton")}
      </Button>
    </form>
  );
}
