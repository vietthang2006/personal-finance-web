import { useSearchParams } from "react-router-dom";
import { Eye, EyeOff, KeyRound, Palette, User } from "lucide-react";
import { useAuth } from "@/features/auth";
import {
  Avatar,
  Button,
  Card,
  PageContainer,
  PageHeader,
  ThemeLangControls,
} from "@/shared/components";
import { useBalancePrivacy } from "@/shared/context/BalancePrivacyContext";
import { useI18n } from "@/shared/i18n/i18nContext";
import ProfileForm from "../components/ProfileForm";
import ChangePasswordForm from "../components/ChangePasswordForm";

export default function ProfilePage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { hidden, toggleHidden } = useBalancePrivacy();
  const isEn = lang === "en";
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab =
    rawTab === "security" || rawTab === "appearance" ? rawTab : "general";
  const displayName = user?.full_name || user?.username || t("app.defaultUser");

  const tabs = [
    { id: "general", label: isEn ? "Profile" : "Hồ sơ", Icon: User },
    { id: "appearance", label: isEn ? "Appearance & Language" : "Giao diện & Ngôn ngữ", Icon: Palette },
    { id: "security", label: isEn ? "Security" : "Bảo mật", Icon: KeyRound },
  ];

  function handleTabChange(nextTab) {
    if (nextTab === "general") {
      searchParams.delete("tab");
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab: nextTab }, { replace: true });
    }
  }

  return (
    <PageContainer as="section" className="space-y-6">
      <PageHeader
        title={t("profile.title")}
        subtitle={t("profile.subtitle")}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Vertical settings navigation on desktop, horizontal pills on mobile */}
        <aside className="lg:col-span-3">
          <nav
            aria-label={isEn ? "Profile sections" : "Phân mục cài đặt"}
            className="flex gap-1.5 overflow-x-auto rounded-[16px] border border-border bg-surface-1 p-1.5 lg:flex-col"
          >
            {tabs.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabChange(id)}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-[10px] px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors",
                    active
                      ? "bg-brand-soft font-semibold text-ink-primary ring-1 ring-brand-border/70"
                      : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
                  ].join(" ")}
                >
                  <Icon
                    className={`size-4 shrink-0 ${active ? "text-brand" : "text-ink-muted"}`}
                    strokeWidth={1.85}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Content pane */}
        <div className="space-y-6 lg:col-span-9">
          {activeTab === "general" && (
            <>
              <div className="bg-aurora-header bg-noise-subtle rounded-[20px] border border-[#263240] p-6 text-[#EAF0F6] shadow-card">
                <div className="flex flex-wrap items-center gap-4">
                  <Avatar
                    name={displayName}
                    tone="brand"
                    size="lg"
                    className="border border-white/20 bg-white/10 text-[#2EE6A6]"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-xl font-semibold tracking-[-0.01em] text-white">
                      {displayName}
                    </h2>
                    <p className="mt-0.5 truncate text-sm text-[#9AA7B6]">
                      {user?.email}
                      {user?.username ? ` · @${user.username}` : ""}
                    </p>
                  </div>
                  {user?.default_currency && (
                    <span className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1 font-mono text-xs font-semibold text-[#2EE6A6]">
                      {user.default_currency}
                    </span>
                  )}
                </div>
              </div>

              <Card tint="default" padding="md">
                <ProfileForm />
              </Card>
            </>
          )}

          {activeTab === "appearance" && (
            <Card tint="default" padding="md" className="divide-y divide-border-soft">
              <div className="pb-5">
                <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
                  {isEn ? "Appearance & Language" : "Giao diện & Ngôn ngữ"}
                </h2>
                <p className="mt-0.5 text-[13px] text-ink-secondary">
                  {isEn
                    ? "Choose light or dark mode and display language."
                    : "Chọn chế độ sáng/tối và ngôn ngữ hiển thị."}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-5">
                <div>
                  <p className="text-sm font-semibold text-ink-primary">
                    {t("theme.label")} & {t("lang.label")}
                  </p>
                  <p className="text-[13px] text-ink-muted">
                    {isEn
                      ? "Applies immediately across all pages."
                      : "Áp dụng ngay trên toàn bộ trang."}
                  </p>
                </div>
                <ThemeLangControls />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-5">
                <div>
                  <p className="text-sm font-semibold text-ink-primary">
                    {isEn ? "Hide Balances (******)" : "Chế độ ẩn số dư (******)"}
                  </p>
                  <p className="text-[13px] text-ink-muted">
                    {isEn
                      ? "Mask all monetary amounts on screen with asterisks. Shortcut: Shift + B."
                      : "Che toàn bộ số tiền trên màn hình bằng dấu sao (******). Phím tắt: Shift + B."}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={toggleHidden}>
                  {hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  <span>
                    {hidden
                      ? isEn
                        ? "Currently hidden"
                        : "Đang ẩn số dư"
                      : isEn
                        ? "Currently visible"
                        : "Đang hiện số dư"}
                  </span>
                </Button>
              </div>
            </Card>
          )}

          {activeTab === "security" && (
            <Card tint="default" padding="md">
              <ChangePasswordForm />
            </Card>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
