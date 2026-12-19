import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/features/auth";
import { BrandLogo, ThemeLangControls } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function LandingNavbar() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";

  const links = [
    { href: "#top", label: isEn ? "Overview" : "Siêu công cụ" },
    { href: "#bank-privacy", label: isEn ? "Privacy Journey" : "Hành trình Bảo mật" },
    { href: "#features", label: isEn ? "Explore" : "Khám phá" },
    { href: "#calculator", label: isEn ? "Goal Planner" : "Tính thử" },
    { href: "#faq", label: isEn ? "Guides & FAQ" : "Hỏi đáp" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#2FE3AC]/20 bg-[#051310]/92 text-[#F0FAF6] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="inline-flex items-center py-1 transition-opacity hover:opacity-90"
        >
          <BrandLogo
            size="md"
            variant="inverse"
            showTagline
            tagline={isEn ? "Personal Finance" : "Tài chính cá nhân"}
          />
        </a>

        <nav
          aria-label={isEn ? "Landing navigation" : "Điều hướng trang chủ"}
          className="hidden items-center gap-6 md:flex"
        >
          {links.map((item, idx) => (
            <a
              key={item.href}
              href={item.href}
              className={[
                "text-[13px] font-semibold tracking-wide transition-colors",
                idx === 0
                  ? "text-[#4FF2BF]"
                  : "text-[#B8D4CA] hover:text-white",
              ].join(" ")}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeLangControls variant="compact" />

          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#2FE3AC]/45 bg-brand-gradient px-4 text-xs font-semibold text-white shadow-glow transition-[background-color,box-shadow] hover:bg-brand-gradient-hover sm:text-sm"
            >
              <span>{isEn ? "Open Dashboard" : "Vào Trung tâm"}</span>
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-9 items-center rounded-[10px] border border-[#2FE3AC]/25 bg-[#0C4137]/45 px-4 text-sm font-semibold text-[#E2F7F0] transition-colors hover:border-[#2FE3AC]/55 hover:bg-[#0C4137]/80 sm:inline-flex"
              >
                {isEn ? "Sign in" : "Đăng nhập"}
              </Link>
              <Link
                to="/register"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#2FE3AC]/45 bg-brand-gradient px-4 text-xs font-semibold text-white shadow-glow transition-[background-color,box-shadow] hover:bg-brand-gradient-hover sm:text-sm"
              >
                <span>{isEn ? "Get started" : "Đăng ký"}</span>
                <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
