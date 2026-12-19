import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileUp,
  Globe,
  HandCoins,
  Keyboard,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PieChart,
  Plus,
  Search,
  Shield,
  Sun,
  Target,
  TrendingUp,
  User,
  Wallet,
  X,
} from "lucide-react";
import {
  Avatar,
  BrandLogo,
  Button,
  CommandPalette,
  Drawer,
} from "@/shared/components";
import { useBalancePrivacy } from "@/shared/context/BalancePrivacyContext";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useTheme } from "@/shared/theme/themeContext";
import { useAuth } from "@/features/auth";
import { NotificationBell } from "@/features/notifications";

const COLLAPSE_KEY = "pf_sidebar_collapsed";

function readCollapsed() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { hidden, toggleHidden } = useBalancePrivacy();
  const location = useLocation();
  const navigate = useNavigate();
  const isEn = lang === "en";

  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [paletteState, setPaletteState] = useState({ open: false, mode: "commands" });
  const userMenuRef = useRef(null);
  const gChordRef = useRef(false);
  const gTimerRef = useRef(null);

  const displayName = user?.full_name || user?.username || t("app.defaultUser");
  const isAdmin = Array.isArray(user?.roles) && user.roles.includes("admin");

  const navGroups = useMemo(
    () => [
      {
        id: "overview",
        label: isEn ? "Overview" : "Tổng quan",
        items: [
          { to: "/dashboard", label: t("nav.dashboard"), Icon: LayoutDashboard },
          { to: "/reports", label: isEn ? "Reports" : "Báo cáo", Icon: BarChart3 },
        ],
      },
      {
        id: "cashflow",
        label: isEn ? "Cashflow" : "Dòng tiền",
        items: [
          { to: "/transactions", label: t("nav.transactions"), Icon: ArrowLeftRight },
          { to: "/imports", label: t("nav.imports"), Icon: FileUp },
        ],
      },
      {
        id: "planning",
        label: isEn ? "Planning" : "Kế hoạch",
        items: [
          { to: "/budgets", label: t("nav.budgets"), Icon: PieChart },
          { to: "/goals", label: t("nav.goals"), Icon: Target },
        ],
      },
      {
        id: "wealth",
        label: isEn ? "Wealth" : "Tài sản",
        items: [
          { to: "/accounts", label: t("nav.accounts"), Icon: Wallet },
          { to: "/investments", label: isEn ? "Investments" : "Đầu tư", Icon: TrendingUp },
          { to: "/loans", label: isEn ? "Loans & Lending" : "Vay & Cho vay", Icon: HandCoins },
        ],
      },
      ...(isAdmin
        ? [
            {
              id: "admin",
              label: isEn ? "System" : "Hệ thống",
              items: [{ to: "/admin", label: t("nav.admin"), Icon: Shield }],
            },
          ]
        : []),
    ],
    [isEn, t, isAdmin]
  );

  const currentPageLabel = useMemo(() => {
    const p = location.pathname;
    if (p.startsWith("/profile")) return t("profile.title");
    if (p.startsWith("/admin")) return t("nav.admin");
    for (const group of navGroups) {
      for (const item of group.items) {
        if (p.startsWith(item.to)) return item.label;
      }
    }
    return t("nav.dashboard");
  }, [location.pathname, navGroups, t]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  // Global keyboard shortcuts: Ctrl/Cmd+K, N, ?, and G + O/A/T/I/B/G
  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteState((prev) =>
          prev.open && prev.mode === "commands"
            ? { open: false, mode: "commands" }
            : { open: true, mode: "commands" }
        );
        return;
      }

      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (e.key === "?") {
        e.preventDefault();
        setPaletteState({ open: true, mode: "shortcuts" });
        return;
      }
      if (key === "n" && !gChordRef.current) {
        e.preventDefault();
        navigate("/transactions?action=new");
        return;
      }
      if (gChordRef.current) {
        gChordRef.current = false;
        clearTimeout(gTimerRef.current);
        const routes = {
          o: "/dashboard",
          r: "/reports",
          a: "/accounts",
          t: "/transactions",
          i: "/imports",
          b: "/budgets",
          g: "/goals",
          p: "/profile",
        };
        if (routes[key]) {
          e.preventDefault();
          navigate(routes[key]);
        }
        return;
      }
      if (key === "g") {
        gChordRef.current = true;
        clearTimeout(gTimerRef.current);
        gTimerRef.current = setTimeout(() => {
          gChordRef.current = false;
        }, 900);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(gTimerRef.current);
    };
  }, [navigate]);

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    function handleOutside(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [userMenuOpen]);

  const navLinkClass = ({ isActive }) =>
    [
      "group relative flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px]",
      "transition-[background-color,color] duration-150",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
      collapsed ? "justify-center px-2" : "",
      isActive
        ? "bg-brand-soft font-semibold text-brand-700"
        : "font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
    ].join(" ");

  const mobileTabClass = ({ isActive }) =>
    [
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium transition-colors",
      isActive ? "text-brand font-semibold" : "text-ink-muted hover:text-ink-primary",
    ].join(" ");

  return (
    <div className="min-h-screen w-full bg-canvas text-ink-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[10px] focus:bg-brand-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#061310]"
      >
        {t("app.skipToContent")}
      </a>

      <div className="flex min-h-screen w-full flex-col lg:flex-row">
        {/* Desktop Collapsible Sidebar (Grouped, clean — no duplicate theme/lang/logout clutter) */}
        <aside
          aria-label={t("nav.sidebarAria")}
          className={[
            "hidden shrink-0 flex-col border-r border-border bg-surface-1 transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen",
            collapsed ? "w-[68px]" : "w-[228px]",
          ].join(" ")}
        >
          <div
            className={[
              "flex h-14 shrink-0 items-center border-b border-border-soft px-3.5",
              collapsed ? "justify-center" : "justify-between",
            ].join(" ")}
          >
            <Link
              to="/dashboard"
              className="inline-flex items-center text-ink-primary transition-opacity hover:opacity-90"
            >
              <BrandLogo size="sm" showText={!collapsed} />
            </Link>
          </div>

          <nav
            aria-label={t("nav.primaryAria")}
            className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3"
          >
            {navGroups.map((group) => (
              <div key={group.id} className="space-y-0.5">
                {!collapsed && (
                  <p className="px-2.5 pb-1 text-[10.5px] font-medium uppercase tracking-[0.07em] text-ink-muted">
                    {group.label}
                  </p>
                )}
                {group.items.map((item) => {
                  const Icon = item.Icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={collapsed ? item.label : undefined}
                      className={navLinkClass}
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={[
                              "size-[18px] shrink-0 transition-colors",
                              isActive
                                ? "text-brand"
                                : "text-ink-muted group-hover:text-ink-primary",
                            ].join(" ")}
                            strokeWidth={1.85}
                            aria-hidden="true"
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Clean collapse toggle only */}
          <div className="shrink-0 border-t border-border-soft p-3">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={
                collapsed
                  ? isEn
                    ? "Expand sidebar"
                    : "Mở rộng thanh bên"
                  : isEn
                    ? "Collapse sidebar"
                    : "Thu gọn thanh bên"
              }
              className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-transparent text-xs font-medium text-ink-muted transition-colors hover:border-border hover:bg-surface-hover hover:text-ink-primary"
            >
              {collapsed ? (
                <ChevronRight className="size-4" strokeWidth={2} />
              ) : (
                <>
                  <ChevronLeft className="size-4" strokeWidth={2} />
                  <span>{isEn ? "Collapse" : "Thu gọn"}</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Unified Topbar (Desktop & Mobile) */}
          <header className="glass-panel sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border px-4 sm:px-5 lg:px-7">
            {/* Left: Mobile Menu + Breadcrumb */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={t("nav.openMenu")}
                className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface-2 text-ink-primary transition-colors hover:bg-surface-hover lg:hidden"
              >
                <Menu className="size-5" strokeWidth={1.8} />
              </button>

              <Link to="/dashboard" className="inline-flex items-center lg:hidden">
                <BrandLogo size="sm" />
              </Link>

              <nav
                aria-label="Breadcrumb"
                className="hidden items-center gap-2 text-[13px] lg:flex"
              >
                <Link
                  to="/dashboard"
                  className="font-medium text-ink-muted transition-colors hover:text-ink-primary"
                >
                  FINP
                </Link>
                <span className="text-border-strong" aria-hidden="true">/</span>
                <span className="truncate font-semibold text-ink-primary">
                  {currentPageLabel}
                </span>
              </nav>
            </div>

            {/* Right: Ctrl+K Search, Hide Balance, Notification, + Add Tx, Avatar Menu */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setPaletteState({ open: true, mode: "commands" })}
                className="hidden h-9 w-56 cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-border bg-surface-2 px-3 text-xs text-ink-muted transition-colors hover:border-border-strong hover:text-ink-primary md:flex xl:w-64"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="size-3.5 shrink-0" strokeWidth={2} />
                  <span className="truncate">
                    {isEn ? "Search or command…" : "Tìm kiếm hoặc gõ lệnh…"}
                  </span>
                </span>
                <kbd className="rounded-[5px] border border-border bg-surface-1 px-1.5 py-0.5 font-technical text-[10px] font-medium text-ink-secondary">
                  Ctrl K
                </kbd>
              </button>

              <button
                type="button"
                onClick={toggleHidden}
                title={
                  hidden
                    ? isEn
                      ? "Show balances (Shift+B)"
                      : "Hiện số dư (Shift+B)"
                    : isEn
                      ? "Hide balances (Shift+B)"
                      : "Ẩn số dư (Shift+B)"
                }
                aria-label={
                  hidden
                    ? isEn
                      ? "Show balances"
                      : "Hiện số dư"
                    : isEn
                      ? "Hide balances"
                      : "Ẩn số dư"
                }
                aria-pressed={hidden}
                className={[
                  "inline-flex size-9 cursor-pointer items-center justify-center rounded-[10px] border transition-colors",
                  hidden
                    ? "border-brand-border bg-brand-soft text-brand"
                    : "border-border bg-surface-2 text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                ].join(" ")}
              >
                {hidden ? (
                  <EyeOff className="size-4" strokeWidth={1.9} />
                ) : (
                  <Eye className="size-4" strokeWidth={1.9} />
                )}
              </button>

              <NotificationBell variant="icon" />

              <Button
                variant={
                  location.pathname.startsWith("/accounts") ||
                  location.pathname.startsWith("/budgets") ||
                  location.pathname.startsWith("/goals")
                    ? "secondary"
                    : "primary"
                }
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => navigate("/transactions?action=new")}
              >
                <Plus className="size-4" strokeWidth={2.2} aria-hidden="true" />
                <span>{isEn ? "Add transaction" : "Thêm giao dịch"}</span>
              </Button>

              {/* Avatar Dropdown Menu (Profile, Theme, Language, Shortcuts, Logout) */}
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  aria-label={displayName}
                  className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-border bg-surface-2 p-1 pr-2 transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <Avatar name={displayName} tone="brand" size="sm" />
                  <ChevronDown
                    className={[
                      "hidden size-3.5 text-ink-muted transition-transform duration-150 sm:block",
                      userMenuOpen ? "rotate-180" : "",
                    ].join(" ")}
                    strokeWidth={2}
                  />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="animate-modal-enter absolute right-0 z-40 mt-2 w-64 rounded-[14px] border border-border bg-surface-1 p-1.5 shadow-[var(--shadow-popover)]"
                  >
                    <div className="border-b border-border-soft px-3 py-2.5">
                      <p className="truncate text-[13px] font-semibold text-ink-primary">
                        {displayName}
                      </p>
                      {user?.email && (
                        <p className="truncate text-xs text-ink-muted">{user.email}</p>
                      )}
                    </div>

                    <div className="py-1">
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-surface-hover"
                      >
                        <User className="size-4 text-ink-muted" strokeWidth={1.8} />
                        <span>{t("profile.title")}</span>
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleTheme}
                        className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-surface-hover"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          {theme === "dark" ? (
                            <Sun className="size-4 text-ink-muted" strokeWidth={1.8} />
                          ) : (
                            <Moon className="size-4 text-ink-muted" strokeWidth={1.8} />
                          )}
                          <span>{t("theme.label")}</span>
                        </span>
                        <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                          {theme === "dark" ? t("theme.dark") : t("theme.light")}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setLang(isEn ? "vi" : "en")}
                        className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-surface-hover"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Globe className="size-4 text-ink-muted" strokeWidth={1.8} />
                          <span>{t("lang.label")}</span>
                        </span>
                        <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                          {isEn ? "EN" : "VI"}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setPaletteState({ open: true, mode: "shortcuts" });
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-surface-hover"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Keyboard className="size-4 text-ink-muted" strokeWidth={1.8} />
                          <span>{isEn ? "Shortcuts" : "Phím tắt"}</span>
                        </span>
                        <kbd className="rounded-[5px] border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                          ?
                        </kbd>
                      </button>
                    </div>

                    <div className="border-t border-border-soft pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-danger transition-colors hover:bg-danger-bg"
                      >
                        <LogOut className="size-4" strokeWidth={1.8} />
                        <span>{t("nav.logout")}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main
            id="main-content"
            className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:py-8"
          >
            <Outlet />
          </main>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-overlay backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <div
            id="mobile-primary-nav"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface-1 shadow-shell"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border-soft px-4">
              <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                <BrandLogo size="sm" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t("common.close")}
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface-2 text-ink-secondary"
              >
                <X className="size-4.5" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {navGroups.map((group) => (
                <div key={group.id} className="space-y-1">
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.Icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={navLinkClass}
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={`size-[18px] shrink-0 ${isActive ? "text-brand" : "text-ink-muted"}`}
                              strokeWidth={1.85}
                            />
                            <span>{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (5 slots with floating center "+" FAB) */}
      <nav
        aria-label={t("nav.bottomAria")}
        className="glass-panel fixed inset-x-0 bottom-0 z-30 flex items-end justify-around gap-1 border-t border-border px-2 pt-1.5 pb-safe lg:hidden"
      >
        <NavLink to="/dashboard" className={mobileTabClass}>
          <LayoutDashboard className="size-5" strokeWidth={1.85} />
          <span className="truncate">{t("nav.dashboard")}</span>
        </NavLink>

        <NavLink to="/transactions" className={mobileTabClass}>
          <ArrowLeftRight className="size-5" strokeWidth={1.85} />
          <span className="truncate">{t("nav.transactions")}</span>
        </NavLink>

        <button
          type="button"
          onClick={() => setQuickSheetOpen(true)}
          aria-label={isEn ? "Add transaction" : "Thêm giao dịch"}
          className="-mt-4 flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-[var(--color-brand-ink)] shadow-sm transition-transform active:scale-95"
        >
          <Plus className="size-6" strokeWidth={2.4} />
        </button>

        <NavLink to="/accounts" className={mobileTabClass}>
          <Wallet className="size-5" strokeWidth={1.85} />
          <span className="truncate">{t("nav.accounts")}</span>
        </NavLink>

        <button
          type="button"
          onClick={() => setMoreSheetOpen(true)}
          aria-label={isEn ? "More pages" : "Thêm mục"}
          className="flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-ink-muted transition-colors hover:text-ink-primary"
        >
          <MoreHorizontal className="size-5" strokeWidth={1.85} />
          <span className="truncate">{isEn ? "More" : "Thêm"}</span>
        </button>
      </nav>

      {/* Mobile More Navigation Sheet */}
      <Drawer
        open={moreSheetOpen}
        side="bottom"
        title={isEn ? "More" : "Thêm"}
        onClose={() => setMoreSheetOpen(false)}
      >
        <div className="grid grid-cols-1 gap-2">
          {[
            { to: "/reports", label: isEn ? "Reports" : "Báo cáo", Icon: BarChart3 },
            { to: "/imports", label: t("nav.imports"), Icon: FileUp },
            { to: "/budgets", label: t("nav.budgets"), Icon: PieChart },
            { to: "/goals", label: t("nav.goals"), Icon: Target },
            ...(isAdmin ? [{ to: "/admin", label: t("nav.admin"), Icon: Shield }] : []),
            { to: "/profile", label: t("profile.title"), Icon: User },
          ].map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMoreSheetOpen(false)}
              className="flex items-center gap-3 rounded-[12px] border border-border bg-surface-2 px-4 py-3 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-hover"
            >
              <Icon className="size-4.5 text-brand" strokeWidth={1.85} />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </Drawer>

      {/* Mobile Quick Add Bottom Sheet */}
      <Drawer
        open={quickSheetOpen}
        side="bottom"
        title={isEn ? "Quick Action" : "Thao tác nhanh"}
        subtitle={
          isEn
            ? "Record money movement in one tap."
            : "Ghi nhận dòng tiền chỉ trong một chạm."
        }
        onClose={() => setQuickSheetOpen(false)}
      >
        <div className="grid grid-cols-1 gap-3">
          <Button
            size="lg"
            block
            onClick={() => {
              setQuickSheetOpen(false);
              navigate("/transactions?action=new");
            }}
          >
            <Plus className="size-4.5" />
            <span>{isEn ? "Record Income / Expense" : "Ghi giao dịch Thu / Chi"}</span>
          </Button>
          <Button
            variant="secondary"
            size="lg"
            block
            onClick={() => {
              setQuickSheetOpen(false);
              navigate("/transactions?tab=transfers&action=new-transfer");
            }}
          >
            <ArrowLeftRight className="size-4.5" />
            <span>{isEn ? "Internal Wallet Transfer" : "Chuyển tiền nội bộ"}</span>
          </Button>
          <Button
            variant="secondary"
            size="lg"
            block
            onClick={() => {
              setQuickSheetOpen(false);
              navigate("/imports");
            }}
          >
            <FileUp className="size-4.5" />
            <span>{t("nav.imports")}</span>
          </Button>
        </div>
      </Drawer>

      {/* Global Command Palette (Ctrl/Cmd + K) & Shortcuts (?) */}
      <CommandPalette
        open={paletteState.open}
        mode={paletteState.mode}
        isAdmin={isAdmin}
        onClose={() => setPaletteState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
