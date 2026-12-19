import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import { useAuth } from "@/features/auth";
import { BrandLogo, ThemeLangControls } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function LandingNavbar() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const links = [
    { href: "#top", label: isEn ? "Product" : "Sản phẩm" },
    { href: "#playground", label: isEn ? "Planning" : "Lập kế hoạch" },
    { href: "#features", label: isEn ? "Features" : "Tính năng" },
    { href: "#bank-privacy", label: isEn ? "Security" : "Bảo mật" },
    { href: "#faq", label: isEn ? "FAQ" : "Hỏi đáp" },
  ];

  return (
    <header className="glass-panel sticky top-0 z-40 border-b border-border">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="inline-flex items-center py-1 transition-opacity hover:opacity-90"
        >
          <BrandLogo
            size="md"
            showTagline
            tagline={isEn ? "Personal Finance" : "Tài chính cá nhân"}
          />
        </a>

        <nav
          aria-label={isEn ? "Landing navigation" : "Điều hướng trang chủ"}
          className="hidden items-center gap-7 md:flex"
        >
          {links.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-[13.5px] font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeLangControls variant="compact" />

          {user ? (
            <Link
              to="/dashboard"
              className="hidden h-9 items-center gap-1.5 rounded-[10px] bg-brand px-4 text-xs font-semibold text-[var(--color-brand-ink)] transition-colors hover:bg-brand-hover sm:inline-flex sm:text-sm"
            >
              <span>{isEn ? "Open Dashboard" : "Vào Trung tâm"}</span>
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-9 items-center rounded-[10px] border border-border bg-surface-1 px-4 text-sm font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover sm:inline-flex"
              >
                {isEn ? "Sign in" : "Đăng nhập"}
              </Link>
              <Link
                to="/register"
                className="group hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-brand px-4 text-xs font-semibold text-[var(--color-brand-ink)] transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-brand-hover active:translate-y-0 sm:inline-flex sm:text-sm"
              >
                <span>{isEn ? "Get started" : "Bắt đầu"}</span>
                <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={2} aria-hidden="true" />
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={isEn ? "Toggle navigation menu" : "Mở menu điều hướng"}
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface-1 text-ink-primary md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="size-4.5" strokeWidth={2} />
            ) : (
              <Menu className="size-4.5" strokeWidth={2} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-border bg-surface-1 px-4 pb-5 pt-3 shadow-card md:hidden">
          <nav aria-label={isEn ? "Mobile navigation" : "Điều hướng di động"} className="flex flex-col gap-1">
            {links.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-[10px] px-3 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink-primary"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-border-soft pt-4">
            {user ? (
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-brand px-4 text-sm font-semibold text-[var(--color-brand-ink)]"
              >
                <span>{isEn ? "Open Dashboard" : "Vào Trung tâm"}</span>
                <ArrowRight className="size-4" strokeWidth={2} />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-brand px-4 text-sm font-semibold text-[var(--color-brand-ink)]"
                >
                  <span>{isEn ? "Get started free" : "Tạo tài khoản miễn phí"}</span>
                  <ArrowRight className="size-4" strokeWidth={2} />
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-[10px] border border-border bg-surface-2 px-4 text-sm font-semibold text-ink-primary"
                >
                  {isEn ? "Sign in" : "Đăng nhập"}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
