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
    { href: "#bank-privacy", label: isEn ? "Bank Statements & Privacy" : "Sao kê & Bảo mật" },
    { href: "#features", label: isEn ? "Features" : "Tính năng" },
    { href: "#calculator", label: isEn ? "Try Calculator" : "Tính thử" },
    { href: "#faq", label: "FAQ" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border-soft bg-shell/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="inline-flex items-center rounded-xl py-1 transition-opacity hover:opacity-90"
        >
          <BrandLogo
            size="md"
            showTagline
            tagline={isEn ? "Personal Finance" : "Tài chính cá nhân"}
          />
        </a>

        <nav
          aria-label={isEn ? "Landing navigation" : "Điều hướng trang chủ"}
          className="hidden items-center gap-6 md:flex"
        >
          {links.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-ink-secondary transition-colors hover:text-brand-700"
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
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-gradient px-4 text-xs font-semibold text-white shadow-glow transition-[background-color,box-shadow] hover:bg-brand-gradient-hover sm:text-sm"
            >
              <span>{isEn ? "Open Dashboard" : "Vào Dashboard"}</span>
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-9 items-center rounded-full px-4 text-sm font-semibold text-ink-secondary transition-colors hover:bg-brand-50 hover:text-ink-primary sm:inline-flex"
              >
                {isEn ? "Sign in" : "Đăng nhập"}
              </Link>
              <Link
                to="/register"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-gradient px-4 text-xs font-semibold text-white shadow-glow transition-[background-color,box-shadow] hover:bg-brand-gradient-hover sm:text-sm"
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
