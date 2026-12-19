import { Languages, Moon, Sun } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useTheme } from "@/shared/theme/themeContext";

export default function ThemeLangControls({ variant = "compact", className = "" }) {
  const { theme, setTheme, toggleTheme } = useTheme();
  const { lang, setLang, t } = useI18n();
  const isDark = theme === "dark";

  if (variant === "sidebar") {
    return (
      <div className={`flex items-center justify-between gap-2 ${className}`}>
        {/* Toggle 2 trạng thái rõ ràng: Sáng (Sun) | Tối (Moon) */}
        <div
          role="group"
          aria-label={t("theme.label")}
          className="inline-flex h-9 flex-1 items-center rounded-[10px] border border-border bg-surface-2 p-0.5"
        >
          <button
            type="button"
            onClick={() => setTheme("light")}
            aria-pressed={!isDark}
            aria-label={t("theme.switchToLight")}
            title={t("theme.light")}
            className={[
              "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-2 py-1 text-xs font-semibold transition-colors",
              !isDark
                ? "bg-brand-gradient text-white shadow-2xs"
                : "text-ink-muted hover:text-ink-primary",
            ].join(" ")}
          >
            <Sun className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{t("theme.light")}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            aria-pressed={isDark}
            aria-label={t("theme.switchToDark")}
            title={t("theme.dark")}
            className={[
              "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-2 py-1 text-xs font-semibold transition-colors",
              isDark
                ? "bg-brand-gradient text-white shadow-2xs"
                : "text-ink-muted hover:text-ink-primary",
            ].join(" ")}
          >
            <Moon className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{t("theme.dark")}</span>
          </button>
        </div>

        <div
          role="group"
          aria-label={t("lang.switchLanguage")}
          className="inline-flex h-9 shrink-0 items-center rounded-[10px] border border-border bg-surface-2 p-0.5"
        >
          <button
            type="button"
            onClick={() => setLang("vi")}
            aria-pressed={lang === "vi"}
            className={[
              "cursor-pointer rounded-[7px] px-2 py-1 text-[11px] font-semibold transition-colors",
              lang === "vi"
                ? "bg-brand-gradient text-white shadow-2xs"
                : "text-ink-muted hover:text-ink-primary",
            ].join(" ")}
          >
            VI
          </button>
          <button
            type="button"
            onClick={() => setLang("en")}
            aria-pressed={lang === "en"}
            className={[
              "cursor-pointer rounded-[7px] px-2 py-1 text-[11px] font-semibold transition-colors",
              lang === "en"
                ? "bg-brand-gradient text-white shadow-2xs"
                : "text-ink-muted hover:text-ink-primary",
            ].join(" ")}
          >
            EN
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? t("theme.switchToLight") : t("theme.switchToDark")}
        title={isDark ? t("theme.switchToLight") : t("theme.switchToDark")}
        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface text-ink-primary transition-colors duration-200 hover:border-border-strong hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
      >
        {isDark ? (
          <Sun className="size-4 text-warning" strokeWidth={1.85} aria-hidden="true" />
        ) : (
          <Moon className="size-4 text-brand-700" strokeWidth={1.85} aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setLang(lang === "vi" ? "en" : "vi")}
        aria-label={t("lang.switchLanguage")}
        title={t("lang.switchLanguage")}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-surface px-3 text-xs font-semibold text-ink-primary transition-colors duration-200 hover:border-border-strong hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
      >
        <Languages className="size-3.5 text-brand-700" strokeWidth={1.85} aria-hidden="true" />
        <span>{lang === "vi" ? "VI" : "EN"}</span>
      </button>
    </div>
  );
}
