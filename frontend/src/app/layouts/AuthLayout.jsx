import { Link, Outlet } from "react-router-dom";
import { ArrowLeft, PieChart, Target, Wallet } from "lucide-react";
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
        className="fixed left-4 top-4 z-30 inline-flex h-9 items-center gap-1.5 rounded-full border border-border-soft bg-shell px-3.5 text-xs font-semibold text-ink-primary shadow-2xs transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
        <span>{isEn ? "Home" : "Trang chủ"}</span>
      </Link>
      <div className="fixed right-4 top-4 z-30">
        <ThemeLangControls variant="compact" />
      </div>
      <div className="w-full max-w-[440px] lg:grid lg:max-w-5xl lg:grid-cols-12 lg:overflow-hidden lg:rounded-[32px] lg:bg-shell lg:shadow-shell">
        {/* Panel thương hiệu bên trái (Desktop >= 1024px) */}
        <section
          aria-label={t("app.title")}
          className="relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:col-span-5 lg:flex"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 15%, rgb(167 154 255 / 0.45) 0%, transparent 45%), radial-gradient(circle at 88% 85%, rgb(139 123 242 / 0.45) 0%, transparent 50%), linear-gradient(155deg, #6C5CE7 0%, #513FCA 52%, #3928A8 100%)",
          }}
        >
          <Link
            to="/"
            className="relative z-10 inline-flex w-fit items-center rounded-xl transition-opacity hover:opacity-90"
          >
            <BrandLogo
              size="lg"
              variant="inverse"
              showTagline
              tagline={isEn ? "Personal Finance" : "Tài chính cá nhân"}
            />
          </Link>

          <div className="relative z-10 my-10 space-y-6">
            <div>
              <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-white">
                {t("auth.heroTitle")}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                {t("auth.heroDesc")}
              </p>
            </div>

            <ul className="space-y-4">
              {VALUE_POINTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3.5">
                    <span
                      className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-white/16 text-white"
                      aria-hidden="true"
                    >
                      <Icon className="size-[18px]" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-white/80">
                        {item.desc}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="relative z-10 text-xs text-white/70">
            FINP · Personal Finance Platform
          </p>
        </section>

        {/* Vùng biểu mẫu xác thực */}
        <main className="flex flex-col justify-center lg:col-span-7 lg:bg-shell lg:p-12">
          {/* Logo rút gọn cho mobile/tablet (< 1024px) */}
          <div className="mb-6 flex flex-col items-center gap-2.5 text-center lg:hidden">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo
                size="lg"
                showTagline
                tagline={isEn ? "Personal Finance" : "Tài chính cá nhân"}
              />
            </Link>
          </div>

          <div className="w-full rounded-[24px] bg-shell p-6 shadow-card sm:p-8 lg:mx-auto lg:max-w-[400px] lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
