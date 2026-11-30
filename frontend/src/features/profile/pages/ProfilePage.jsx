import { useAuth } from "@/features/auth";
import { Avatar, Card, ThemeLangControls } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import ProfileForm from "../components/ProfileForm";
import ChangePasswordForm from "../components/ChangePasswordForm";

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const displayName = user?.full_name || user?.username || t("app.defaultUser");

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-[28px] font-semibold tracking-[-0.015em] text-ink-primary sm:text-[32px]">
          {t("profile.title")}
        </h1>
        <p className="mt-1 text-[13px] text-ink-muted">
          {t("profile.subtitle")}
        </p>
      </header>

      {/* Header hồ sơ: Avatar lớn + tên + email */}
      <Card tint="lavender" decorative padding="md">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            name={displayName}
            tone="brand"
            size="lg"
            className="bg-shell text-brand-700 shadow-xs"
          />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-semibold tracking-[-0.01em] text-ink-primary">
              {displayName}
            </h2>
            <p className="mt-0.5 truncate text-sm text-ink-secondary">
              {user?.email}
              {user?.username ? ` · @${user.username}` : ""}
            </p>
          </div>
          {user?.default_currency && (
            <span className="rounded-full bg-shell/85 px-3.5 py-1.5 font-mono text-xs font-semibold text-brand-700 shadow-2xs">
              {user.default_currency}
            </span>
          )}
        </div>
      </Card>

      <Card tint="default" padding="md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
              {t("profile.preferencesTitle")}
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              {t("theme.label")} & {t("lang.label")}
            </p>
          </div>
          <ThemeLangControls variant="sidebar" className="w-full sm:w-auto" />
        </div>
      </Card>

      <Card tint="default" padding="md">
        <ProfileForm />
      </Card>

      <Card tint="default" padding="md">
        <ChangePasswordForm />
      </Card>
    </section>
  );
}
