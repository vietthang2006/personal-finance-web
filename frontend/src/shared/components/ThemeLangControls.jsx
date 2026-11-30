import { Languages, Moon, Sun } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useTheme } from "@/shared/theme/themeContext";

export default function ThemeLangControls({ variant = "compact", className = "" }) {
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, t } = useI18n();
  const isDark = theme === "dark";

  if (variant === "sidebar") {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? t("theme.switchToLight") : t("theme.switchToDark")}
          title={isDark ? t("theme.switchToLight") : t("theme.switchToDark")}
          className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-border-soft bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors duration-200 hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          {isDark ? (
            <Sun className="size-3.5 shrink-0 text-warning" strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <Moon className="size-3.5 shrink-0 text-brand-700" strokeWidth={1.9} aria-hidden="true" />
          )}
          <span>{isDark ? t("theme.dark") : t("theme.light")}</span>
        </button>

        <div
          role="group"
          aria-label={t("lang.switchLanguage")}
          className="inline-flex h-9 items-center rounded-full border border-border-soft bg-surface p-0.5"
        >
          <button
            type="button"
            onClick={() => setLang("vi")}
            aria-pressed={lang === "vi"}
            className={[
              "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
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
              "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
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
        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-border-soft bg-surface text-ink-primary transition-colors duration-200 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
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
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border-soft bg-surface px-3 text-xs font-semibold text-ink-primary transition-colors duration-200 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <Languages className="size-3.5 text-brand-700" strokeWidth={1.85} aria-hidden="true" />
        <span>{lang === "vi" ? "VI" : "EN"}</span>
      </button>
    </div>
  );
}
