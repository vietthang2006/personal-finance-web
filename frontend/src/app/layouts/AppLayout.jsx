import { useEffect, useState } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import {
  ArrowLeftRight,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  Shield,
  Target,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { navItems } from "@/app/navigation";
import { Avatar } from "@/shared/components";
import { useAuth } from "@/features/auth";

const NAV_ICON_MAP = {
  "/dashboard": LayoutDashboard,
  "/accounts": Wallet,
  "/transactions": ArrowLeftRight,
  "/imports": FileUp,
  "/budgets": PieChart,
  "/goals": Target,
  "/admin": Shield,
};

const MOBILE_BOTTOM_PATHS = [
  "/dashboard",
  "/accounts",
  "/transactions",
  "/budgets",
  "/goals",
];

const sidebarNavClass = ({ isActive }) =>
  [
    "group flex items-center gap-3 rounded-full px-4 py-3 text-sm font-medium",
    "transition-[background-color,color,box-shadow] duration-200",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
    isActive
      ? "bg-brand-gradient text-white shadow-glow"
      : "text-ink-secondary hover:bg-brand-50 hover:text-ink-primary",
  ].join(" ");

const bottomNavClass = ({ isActive }) =>
  [
    "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-medium",
    "transition-colors duration-200",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
    isActive ? "text-brand-700" : "text-ink-muted hover:text-ink-primary",
  ].join(" ");

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName = user?.full_name || user?.username || "Người dùng";
  const isAdmin = Array.isArray(user?.roles) && user.roles.includes("admin");

  const resolvedNavItems = isAdmin
    ? [...navItems, { to: "/admin", label: "Quản trị" }]
    : navItems;

  const mobileBottomItems = navItems.filter((item) =>
    MOBILE_BOTTOM_PATHS.includes(item.to)
  );

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  function renderNavIcon(path, isActive = false) {
    const Icon = NAV_ICON_MAP[path] ?? LayoutDashboard;
    return (
      <Icon
        className={[
          "size-[19px] shrink-0 transition-colors duration-200",
          isActive
            ? "text-white"
            : "text-ink-muted group-hover:text-brand-700",
        ].join(" ")}
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink-primary xl:p-5">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-glow"
      >
        Chuyển đến nội dung chính
      </a>

      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col bg-shell lg:flex-row xl:min-h-[calc(100vh-2.5rem)] xl:overflow-clip xl:rounded-[28px] xl:shadow-shell">
        {/* Sidebar dọc trên desktop (>= 1024px) */}
        <aside
          aria-label="Thanh điều hướng bên"
          className="hidden w-[248px] shrink-0 flex-col justify-between border-r border-border-soft bg-shell px-4 py-6 lg:flex"
        >
          <div className="space-y-8">
            {/* Thương hiệu */}
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-3 rounded-2xl px-2 py-1 text-ink-primary transition-opacity duration-200 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-glow"
                aria-hidden="true"
              >
                <TrendingUp className="size-5" strokeWidth={2} />
              </span>
              <span className="text-base font-semibold tracking-[-0.01em] text-ink-primary">
                Chi tiêu cá nhân
              </span>
            </Link>

            {/* Menu điều hướng chính */}
            <nav aria-label="Điều hướng chính" className="flex flex-col gap-1.5">
              {resolvedNavItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={sidebarNavClass}>
                  {({ isActive }) => (
                    <>
                      {renderNavIcon(item.to, isActive)}
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Chân sidebar: hồ sơ & đăng xuất */}
          <div className="mt-8 space-y-2 border-t border-border-soft pt-5">
            <Link
              to="/profile"
              className="flex items-center gap-3 rounded-2xl p-2.5 transition-colors duration-200 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <Avatar name={displayName} tone="brand" size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-primary">
                  {displayName}
                </p>
                {user?.email && (
                  <p className="truncate text-xs text-ink-muted">{user.email}</p>
                )}
              </div>
            </Link>

            <button
              type="button"
              onClick={logout}
              className="flex h-10 w-full cursor-pointer items-center gap-3 rounded-full px-4 text-sm font-medium text-ink-secondary transition-colors duration-200 hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <LogOut className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </aside>

        {/* Thanh trên thiết bị di động & máy tính bảng (< 1024px) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border-soft bg-shell/95 px-4 backdrop-blur-md sm:px-6 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-primary-nav"
              aria-label={mobileOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-surface text-ink-primary transition-colors duration-200 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              {mobileOpen ? (
                <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center gap-2.5 rounded-xl py-1 pr-1 text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-xs"
                aria-hidden="true"
              >
                <TrendingUp className="size-4" strokeWidth={2} />
              </span>
              <span className="text-[15px] font-semibold tracking-[-0.01em]">
                Chi tiêu cá nhân
              </span>
            </Link>
          </div>

          <Link
            to="/profile"
            onClick={() => setMobileOpen(false)}
            aria-label={`Hồ sơ của ${displayName}`}
            className="inline-flex items-center gap-2 rounded-full p-1 transition-colors duration-200 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <Avatar name={displayName} tone="brand" size="sm" />
          </Link>
        </header>

        {/* Drawer di động */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-overlay backdrop-blur-xs"
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
            />
            <div
              id="mobile-primary-nav"
              className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between bg-shell px-4 py-5 shadow-shell"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-2 px-2">
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center gap-2.5"
                  >
                    <span
                      className="flex size-9 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-glow"
                      aria-hidden="true"
                    >
                      <TrendingUp className="size-4.5" strokeWidth={2} />
                    </span>
                    <span className="text-base font-semibold tracking-[-0.01em] text-ink-primary">
                      Chi tiêu cá nhân
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Đóng menu"
                    className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-surface text-ink-secondary hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    <X className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>

                <nav aria-label="Điều hướng di động" className="flex flex-col gap-1.5">
                  {resolvedNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={sidebarNavClass}
                    >
                      {({ isActive }) => (
                        <>
                          {renderNavIcon(item.to, isActive)}
                          <span className="truncate">{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  ))}
                </nav>
              </div>

              <div className="space-y-2 border-t border-border-soft pt-4">
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 rounded-2xl p-2.5 transition-colors hover:bg-brand-50"
                >
                  <Avatar name={displayName} tone="brand" size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-primary">
                      {displayName}
                    </p>
                    {user?.email && (
                      <p className="truncate text-xs text-ink-muted">{user.email}</p>
                    )}
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="flex h-10 w-full cursor-pointer items-center gap-3 rounded-full px-4 text-sm font-medium text-ink-secondary transition-colors hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <LogOut className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Nội dung chính */}
        <main
          id="main-content"
          className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:py-8"
        >
          <Outlet />
        </main>
      </div>

      {/* Thanh điều hướng dưới cùng trên di động (< 1024px) */}
      <nav
        aria-label="Điều hướng nhanh"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around gap-1 border-t border-border-soft bg-shell/95 px-2 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
      >
        {mobileBottomItems.map((item) => {
          const Icon = NAV_ICON_MAP[item.to] ?? LayoutDashboard;
          return (
            <NavLink key={item.to} to={item.to} className={bottomNavClass}>
              {({ isActive }) => (
                <>
                  <span
                    className={[
                      "flex size-8 items-center justify-center rounded-full transition-colors duration-200",
                      isActive ? "bg-brand-100 text-brand-700" : "",
                    ].join(" ")}
                  >
                    <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
