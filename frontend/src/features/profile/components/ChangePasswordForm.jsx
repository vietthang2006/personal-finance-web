import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Info, Mail } from "lucide-react";
import { useAuth } from "@/features/auth";
import { Button, FormError, Input, RateLimitBanner } from "@/shared/components";
import { useRateLimitCountdown } from "@/shared/hooks/useRateLimitCountdown";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  passwordError,
  translatePasswordServerError,
} from "@/shared/lib/validators";
import { useChangePassword } from "../hooks";

const EMPTY = { old_password: "", new_password: "", confirm: "" };

export default function ChangePasswordForm() {
  const { user, checkSession } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";
  const navigate = useNavigate();
  const change = useChangePassword();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);
  const { isCoolingDown, cooldownMessage, startFromError } = useRateLimitCountdown();
  const hasPassword = user?.has_password !== false;

  if (!hasPassword) {
    return (
      <div>
        <div className="mb-4">
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
            {isEn ? "Account Password" : "Mật khẩu tài khoản"}
          </h2>
        </div>

        <div className="flex items-start gap-3 rounded-[10px] border border-brand-border border-l-4 border-l-brand-500 bg-brand-50/70 px-4 py-3.5 text-[13px] text-ink-secondary">
          <Info
            className="mt-0.5 size-4 shrink-0 text-brand-700"
            strokeWidth={2}
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            {isEn
              ? "This account signs in with Google and does not have a password set yet. You can set a password via email if you also want to sign in with email and password."
              : "Tài khoản đang đăng nhập bằng Google và chưa thiết lập mật khẩu. Bạn có thể tạo mật khẩu mới qua email nếu muốn đăng nhập thêm bằng email và mật khẩu."}
          </p>
        </div>

        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              navigate("/forgot-password", {
                state: { email: user?.email || "", fromOAuthProfile: true },
              })
            }
          >
            <Mail className="size-4" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn ? "Set password via email" : "Thiết lập mật khẩu qua email"}
            </span>
          </Button>
        </div>
      </div>
    );
  }

  const onChange = (e) => {
    setDone(false);
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors((prev) => ({ ...prev, [e.target.name]: "" }));
  };

  function handleSubmit(e) {
    e.preventDefault();
    if (isCoolingDown) return;
    setDone(false);
    setFormError("");

    const found = {};
    if (!form.old_password) {
      found.old_password = isEn
        ? "Please enter your current password"
        : "Vui lòng nhập mật khẩu hiện tại";
    }
    const pe = passwordError(form.new_password, {
      email: user?.email,
      username: user?.username,
      oldPassword: form.old_password,
    });
    if (pe) found.new_password = pe;
    if (form.confirm !== form.new_password) {
      found.confirm = isEn ? "Passwords do not match" : "Mật khẩu xác nhận không khớp";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    change.mutate(
      { old_password: form.old_password, new_password: form.new_password },
      {
        onSuccess: async () => {
          setForm(EMPTY);
          const sessionStillValid = await checkSession();
          if (!sessionStillValid) {
            navigate("/login", {
              replace: true,
              state: { passwordChanged: true },
            });
            return;
          }
          setDone(true);
        },
        onError: (err) => {
          if (startFromError(err)) return;

          if (err.status === 400) {
            setErrors({
              old_password: isEn
                ? "Current password is incorrect"
                : "Mật khẩu hiện tại không đúng",
            });
            return;
          }

          const pwdRuleMsg =
            translatePasswordServerError(err.details?.new_password) ||
            translatePasswordServerError(err.details?.body) ||
            translatePasswordServerError(err.message);

          if (pwdRuleMsg) {
            setErrors({ new_password: pwdRuleMsg });
          } else {
            setFormError(
              err.message || (isEn ? "Could not change password" : "Không thể đổi mật khẩu")
            );
          }
        },
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-5">
        <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
          {isEn ? "Change Password" : "Đổi mật khẩu"}
        </h2>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {isEn
            ? "At least 8 characters with uppercase, lowercase, digit, special character, and different from your old password."
            : "Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, chữ số, ký tự đặc biệt và khác mật khẩu cũ."}
        </p>
      </div>

      <RateLimitBanner message={cooldownMessage} />
      <FormError message={formError} />
      {done && (
        <p className="mb-4 flex items-center gap-2 rounded-[10px] border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
          <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>
            {isEn
              ? "Password changed successfully. Other active sessions have been signed out."
              : "Đã đổi mật khẩu thành công. Các phiên đăng nhập trên thiết bị khác đã được thu hồi."}
          </span>
        </p>
      )}

      <Input
        label={isEn ? "Current password" : "Mật khẩu hiện tại"}
        name="old_password"
        type="password"
        maxLength={72}
        autoComplete="current-password"
        className="bg-shell"
        value={form.old_password}
        onChange={onChange}
        error={errors.old_password}
      />
      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Input
          label={isEn ? "New password" : "Mật khẩu mới"}
          name="new_password"
          type="password"
          maxLength={72}
          autoComplete="new-password"
          value={form.new_password}
          onChange={onChange}
          error={errors.new_password}
        />
        <Input
          label={isEn ? "Confirm new password" : "Nhập lại mật khẩu mới"}
          name="confirm"
          type="password"
          maxLength={72}
          autoComplete="new-password"
          value={form.confirm}
          onChange={onChange}
          error={errors.confirm}
        />
      </div>

      {/* Real-time password strength meter & live checklist */}
      {form.new_password.length > 0 && (() => {
        const pwd = form.new_password;
        const checks = [
          { ok: pwd.length >= 8, label: isEn ? "8+ characters" : "Tối thiểu 8 ký tự" },
          { ok: /[A-Z]/.test(pwd), label: isEn ? "Uppercase (A-Z)" : "Chữ in hoa (A-Z)" },
          { ok: /[a-z]/.test(pwd), label: isEn ? "Lowercase (a-z)" : "Chữ thường (a-z)" },
          { ok: /\d/.test(pwd), label: isEn ? "Number (0-9)" : "Chữ số (0-9)" },
          { ok: /[^A-Za-z0-9]/.test(pwd), label: isEn ? "Special character" : "Ký tự đặc biệt" },
        ];
        const score = checks.filter((c) => c.ok).length;
        const barColor =
          score <= 2 ? "bg-danger" : score <= 4 ? "bg-warning" : "bg-income";
        return (
          <div className="mb-4 space-y-2.5 rounded-[12px] border border-border-soft bg-surface-2 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-secondary">
                {isEn ? "Password strength" : "Độ mạnh mật khẩu"}
              </span>
              <span className="font-mono font-semibold text-ink-primary">
                {score}/5
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-1.5 rounded-full transition-colors ${n <= score ? barColor : "bg-surface-3"}`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs">
              {checks.map((c) => (
                <span
                  key={c.label}
                  className={`inline-flex items-center gap-1 ${c.ok ? "text-income font-medium" : "text-ink-muted"}`}
                >
                  <Check className={`size-3 ${c.ok ? "opacity-100" : "opacity-30"}`} strokeWidth={2.4} />
                  <span>{c.label}</span>
                </span>
              ))}
            </div>
          </div>
        );
      })()}

      <div className="mt-2 flex justify-end">
        <Button type="submit" loading={change.isPending} disabled={isCoolingDown}>
          {isEn ? "Change password" : "Đổi mật khẩu"}
        </Button>
      </div>
    </form>
  );
}
