import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import { navItems } from "@/app/navigation";
import { Button } from "@/shared/components";
import { useAuth } from "@/features/auth";

const PRIMARY_VISIBLE_LIMIT = 6;

const desktopNavClass = ({ isActive }) =>
  [
    "inline-flex h-8 items-center whitespace-nowrap rounded-lg px-3 text-sm transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    isActive
      ? "bg-brand-soft font-medium text-brand"
      : "font-normal text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
  ].join(" ");

const mobileNavClass = ({ isActive }) =>
  [
    "flex items-center rounded-lg px-3 py-2 text-sm transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    isActive
      ? "bg-brand-soft font-medium text-brand"
      : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
  ].join(" ");

function getInitials(user) {
  const raw = (user?.full_name || user?.username || user?.email || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);

  const primaryItems = navItems.slice(0, PRIMARY_VISIBLE_LIMIT);
  const overflowItems = navItems.slice(PRIMARY_VISIBLE_LIMIT);
  const displayName = user?.full_name || user?.username;

  useEffect(() => {
    if (!moreOpen) return;
    function handleOutsideClick(e) {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [moreOpen]);

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] lg:px-8">
          {/* Vùng trái: Logo + Tên sản phẩm */}
          <div className="flex items-center justify-self-start">
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center gap-2.5 rounded-lg py-1 pr-2 text-ink-primary transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand text-white"
                aria-hidden="true"
              >
                <svg
                  className="size-4"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M2.5 11.5L6 8l2.5 2.5L13.5 5" />
                  <path d="M10.5 5h3v3" />
                </svg>
              </span>
              <span className="text-[15px] font-semibold tracking-tight text-ink-primary">
                Chi tiêu cá nhân
              </span>
            </Link>
          </div>

          {/* Vùng giữa: Primary navigation luôn căn giữa theo trục ngang */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 justify-self-center md:flex"
          >
            {primaryItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={desktopNavClass}>
                {item.label}
              </NavLink>
            ))}

            {overflowItems.length > 0 && (
              <div className="relative" ref={moreRef}>
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-3 text-sm text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <span>Thêm</span>
                  <svg
                    className="size-3.5"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4.5 6.5L8 10l3.5-3.5" />
                  </svg>
                </button>

                {moreOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 min-w-44 rounded-xl border border-border bg-surface p-1.5 shadow-md"
                  >
                    {overflowItems.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className={mobileNavClass}
                      >
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )}
          </nav>

          {/* Vùng phải: Tiện ích người dùng (desktop) & nút mở menu (mobile) */}
          <div className="flex items-center gap-2 justify-self-end">
            <div className="hidden items-center gap-2.5 md:flex">
              <Link
                to="/profile"
                className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-sm text-ink-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full border border-brand-border bg-brand-soft text-[11px] font-semibold text-brand"
                  aria-hidden="true"
                >
                  {getInitials(user)}
                </span>
                <span className="max-w-36 truncate font-medium text-ink-primary">
                  {displayName}
                </span>
              </Link>

              <span className="h-4 w-px bg-border" aria-hidden="true" />

              <Button variant="secondary" size="sm" onClick={logout}>
                Đăng xuất
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-primary-nav"
              aria-label={mobileOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:hidden"
            >
              <svg
                className="size-4"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                aria-hidden="true"
              >
                {mobileOpen ? (
                  <path d="M4 4l8 8M12 4l-8 8" />
                ) : (
                  <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Menu gọn trên thiết bị di động (< 768px) */}
        {mobileOpen && (
          <div
            id="mobile-primary-nav"
            className="border-t border-border bg-surface px-4 py-3 md:hidden"
          >
            <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={mobileNavClass}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-ink-primary transition-colors hover:bg-surface-hover"
              >
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-full border border-brand-border bg-brand-soft text-xs font-semibold text-brand"
                  aria-hidden="true"
                >
                  {getInitials(user)}
                </span>
                <span className="truncate font-medium">{displayName}</span>
              </Link>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMobileOpen(false);
                  logout();
                }}
              >
                Đăng xuất
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:py-8 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
