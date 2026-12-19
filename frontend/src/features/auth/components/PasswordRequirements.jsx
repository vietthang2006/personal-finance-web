import { Check } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

function hasSpecialChar(str) {
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    const isAlnum =
      (ch >= "A" && ch <= "Z") ||
      (ch >= "a" && ch <= "z") ||
      (ch >= "0" && ch <= "9");
    if (!isAlnum && !/\s/.test(ch)) return true;
  }
  return false;
}

/**
 * Live password rule helper matching backend & shared/lib/validators.js exactly.
 */
export default function PasswordRequirements({ password = "" }) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  if (!password) return null;

  const rules = [
    {
      key: "len",
      ok: password.length >= 8 && new TextEncoder().encode(password).length <= 72,
      label: isEn ? "At least 8 characters" : "Tối thiểu 8 ký tự",
    },
    {
      key: "upper",
      ok: /[A-Z]/.test(password),
      label: isEn ? "1 uppercase (A–Z)" : "1 chữ hoa (A–Z)",
    },
    {
      key: "lower",
      ok: /[a-z]/.test(password),
      label: isEn ? "1 lowercase (a–z)" : "1 chữ thường (a–z)",
    },
    {
      key: "digit",
      ok: /[0-9]/.test(password),
      label: isEn ? "1 number (0–9)" : "1 chữ số (0–9)",
    },
    {
      key: "special",
      ok: hasSpecialChar(password),
      label: isEn ? "1 special char (@, #, !…)" : "1 ký tự đặc biệt (@, #, !…)",
    },
  ];

  return (
    <ul
      aria-label={isEn ? "Password requirements" : "Yêu cầu mật khẩu"}
      className="-mt-2 mb-4 grid grid-cols-2 gap-x-3 gap-y-1 rounded-[10px] border border-border-soft bg-surface-2 px-3 py-2.5 text-[11px]"
    >
      {rules.map((r) => (
        <li
          key={r.key}
          className={[
            "inline-flex items-center gap-1.5 transition-colors",
            r.ok ? "font-medium text-income" : "text-ink-muted",
          ].join(" ")}
        >
          <span
            className={[
              "inline-flex size-3.5 shrink-0 items-center justify-center rounded-full",
              r.ok ? "bg-income-bg text-income" : "bg-surface-3 text-transparent",
            ].join(" ")}
            aria-hidden="true"
          >
            <Check className="size-2.5" strokeWidth={2.5} />
          </span>
          <span>{r.label}</span>
        </li>
      ))}
    </ul>
  );
}
