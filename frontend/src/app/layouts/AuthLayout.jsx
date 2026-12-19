import { Link, Outlet } from "react-router-dom";
import { ArrowLeft, PieChart, ShieldCheck, Target, Wallet } from "lucide-react";
import { BrandLogo, ThemeLangControls } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function AuthLayout() {
  const { lang, t } = useI18n();
  const isEn = lang === "en";

  const VALUE_POINTS = [
    {
      icon: Wallet,
      title: t("auth.value1Title"),
      desc: t("auth.value1Desc"),
    },
    {
      icon: PieChart,
      title: t("auth.value2Title"),
      desc: t("auth.value2Desc"),
    },
    {
      icon: Target,
      title: t("auth.value3Title"),
      desc: t("auth.value3Desc"),
    },
  ];

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas px-4 py-14 sm:px-6 lg:p-8">
      <Link
        to="/"
        className="fixed left-4 top-4 z-30 inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-surface-1 px-3.5 text-xs font-semibold text-ink-primary shadow-2xs transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
        <span>{isEn ? "Home" : "Trang chủ"}</span>
      </Link>
      <div className="fixed right-4 top-4 z-30">
        <ThemeLangControls variant="compact" />
      </div>

      <div className="w-full max-w-[440px] lg:grid lg:max-w-5xl lg:grid-cols-12 lg:overflow-hidden lg:rounded-[20px] lg:border lg:border-border lg:bg-surface-1 lg:shadow-shell">
        {/* Brand Panel (Desktop >= 1024px) */}
        <section
          aria-label={t("app.title")}
          className="relative hidden flex-col justify-between overflow-hidden bg-[#16382E] p-10 text-[#F2F7F5] lg:col-span-5 lg:flex"
        >
          <Link
            to="/"
            className="relative z-10 inline-flex w-fit items-center transition-opacity hover:opacity-90"
          >
            <BrandLogo
              size="lg"
              variant="inverse"
              showTagline
              tagline={isEn ? "Personal Finance" : "Tài chính cá nhân"}
            />
          </Link>

          <div className="relative z-10 my-8 space-y-6">
            <div>
              <h1 className="font-editorial text-[30px] font-semibold leading-[1.18] tracking-[-0.015em] text-white">
                {t("auth.heroTitle")}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#CBE0D8]">
                {t("auth.heroDesc")}
              </p>
            </div>

            <div className="rounded-[14px] border border-white/12 bg-white/[0.06] p-5">
              <ul className="space-y-4">
                {VALUE_POINTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex items-start gap-3.5">
                      <span
                        className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-white/15 bg-white/10 text-[#9ED2C0]"
                        aria-hidden="true"
                      >
                        <Icon className="size-[17px]" strokeWidth={1.85} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#B6D2C8]">
                          {item.desc}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/12 pt-4 text-xs text-[#A5C6BA]">
            <span>FINP · Personal Finance</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#9ED2C0]">
              <ShieldCheck className="size-3.5" />
              <span>{isEn ? "Private & Secure" : "Riêng tư & Bảo mật"}</span>
            </span>
          </div>
        </section>

        {/* Auth Form Area */}
        <main className="flex flex-col justify-center lg:col-span-7 lg:bg-surface-1 lg:p-12">
          <div className="mb-6 flex flex-col items-center gap-2.5 text-center lg:hidden">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo
                size="lg"
                showTagline
                tagline={isEn ? "Personal Finance" : "Tài chính cá nhân"}
              />
            </Link>
          </div>

          <div className="w-full rounded-[16px] border border-border bg-surface-1 p-6 shadow-card sm:p-8 lg:mx-auto lg:max-w-[400px] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
