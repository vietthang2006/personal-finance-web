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
        className="fixed left-4 top-4 z-30 inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-shell px-3.5 text-xs font-semibold text-ink-primary shadow-2xs transition-colors hover:border-border-strong hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
        <span>{isEn ? "Home" : "Trang chủ"}</span>
      </Link>
      <div className="fixed right-4 top-4 z-30">
        <ThemeLangControls variant="compact" />
      </div>

      <div className="w-full max-w-[440px] lg:grid lg:max-w-5xl lg:grid-cols-12 lg:overflow-hidden lg:rounded-none lg:border lg:border-border-strong/55 lg:bg-shell lg:shadow-shell">
        {/* Vách thương hiệu Lam Kính Sọc Dọc Brunswick Green (Desktop >= 1024px — Ảnh 2 Monestra) */}
        <section
          aria-label={t("app.title")}
          className="bg-fluted-brunswick relative hidden flex-col justify-between overflow-hidden border-r border-[#2FE3AC]/25 p-10 text-[#F0FAF6] lg:col-span-5 lg:flex"
        >
          <div
            aria-hidden="true"
            className="animate-fluted-sweep pointer-events-none absolute -inset-y-10 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#2FE3AC]/14 to-transparent"
          />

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
              <h1 className="font-display text-[32px] font-bold leading-[1.12] tracking-[-0.01em] text-white">
                {t("auth.heroTitle")}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#C4DDD5]">
                {t("auth.heroDesc")}
              </p>
            </div>

            {/* Khối kính mờ sắc cạnh đặt trên nền lam kính dọc (lấy cảm hứng từ Ảnh 2) */}
            <div className="rounded-none border border-[#2FE3AC]/30 bg-[#051713]/75 p-5 backdrop-blur-md">
              <ul className="space-y-4">
                {VALUE_POINTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex items-start gap-3.5">
                      <span
                        className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-none border border-[#2FE3AC]/35 bg-[#0C4137] text-[#4FF2BF]"
                        aria-hidden="true"
                      >
                        <Icon className="size-[17px]" strokeWidth={1.85} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#A5C6BB]">
                          {item.desc}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-[#2FE3AC]/20 pt-4 text-xs text-[#9CC0B4]">
            <span>FINP · Personal Finance Hub</span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4FF2BF]">
              <ShieldCheck className="size-3.5" />
              <span>LOCAL PRIVACY</span>
            </span>
          </div>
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

          <div className="w-full rounded-none border border-border border-t-2 border-t-brand-500 bg-shell p-6 shadow-card sm:p-8 lg:mx-auto lg:max-w-[400px] lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
