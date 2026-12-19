import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  BarChart3,
  Command,
  Eye,
  EyeOff,
  FileUp,
  Globe,
  HandCoins,
  Keyboard,
  LayoutDashboard,
  Moon,
  PieChart,
  Plus,
  Search,
  Shield,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useBalancePrivacy } from "@/shared/context/BalancePrivacyContext";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useTheme } from "@/shared/theme/themeContext";

/**
 * Simple natural-language parser for quick Vietnamese/English expense entry:
 * e.g. "Thêm chi tiêu 50k ăn trưa", "chi 120k cafe", "spend 250000 dinner"
 */
function parseQuickTransaction(raw) {
  const text = raw.trim();
  if (!text) return null;
  const amountMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(k|tr|m|trieu|nghìn|nghin)?\b/i);
  if (!amountMatch) return null;
  let num = Number(amountMatch[1].replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) return null;
  const unit = (amountMatch[2] || "").toLowerCase();
  if (unit === "k" || unit === "nghìn" || unit === "nghin") num *= 1000;
  else if (unit === "tr" || unit === "m" || unit === "trieu") num *= 1000000;

  const isIncome = /\b(thu|lương|nhận|income|salary|receive)\b/i.test(text);
  const note = text
    .replace(amountMatch[0], "")
    .replace(/\b(thêm|ghi|chi tiêu|chi|thu nhập|thu|add|spend|expense|income)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  return {
    type: isIncome ? "income" : "expense",
    amount: Math.round(num),
    note,
  };
}

export default function CommandPalette({ open, mode = "commands", isAdmin = false, onClose }) {
  const navigate = useNavigate();
  const { lang, setLang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { hidden, toggleHidden } = useBalancePrivacy();
  const isEn = lang === "en";

  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open, mode]);

  const quickTx = useMemo(() => parseQuickTransaction(query), [query]);

  const items = useMemo(() => {
    const base = [
      {
        id: "new-tx",
        group: isEn ? "Quick actions" : "Thao tác nhanh",
        label: isEn ? "Add transaction" : "Thêm giao dịch",
        shortcut: "N",
        icon: Plus,
        run: () => navigate("/transactions?action=new"),
      },
      {
        id: "new-transfer",
        group: isEn ? "Quick actions" : "Thao tác nhanh",
        label: isEn ? "Internal wallet transfer" : "Chuyển tiền nội bộ giữa ví",
        icon: ArrowLeftRight,
        run: () => navigate("/transactions?tab=transfers&action=new-transfer"),
      },
      {
        id: "go-dashboard",
        group: isEn ? "Navigation" : "Điều hướng",
        label: t("nav.dashboard"),
        shortcut: "G O",
        icon: LayoutDashboard,
        run: () => navigate("/dashboard"),
      },
      {
        id: "go-reports",
        group: isEn ? "Navigation" : "Điều hướng",
        label: isEn ? "Reports" : "Báo cáo",
        shortcut: "G R",
        icon: BarChart3,
        run: () => navigate("/reports"),
      },
      {
        id: "go-transactions",
        group: isEn ? "Navigation" : "Điều hướng",
        label: t("nav.transactions"),
        shortcut: "G T",
        icon: ArrowLeftRight,
        run: () => navigate("/transactions"),
      },
      {
        id: "go-accounts",
        group: isEn ? "Navigation" : "Điều hướng",
        label: t("nav.accounts"),
        shortcut: "G A",
        icon: Wallet,
        run: () => navigate("/accounts"),
      },
      {
        id: "go-investments",
        group: isEn ? "Navigation" : "Điều hướng",
        label: isEn ? "Investments" : "Đầu tư",
        icon: TrendingUp,
        run: () => navigate("/investments"),
      },
      {
        id: "go-loans",
        group: isEn ? "Navigation" : "Điều hướng",
        label: isEn ? "Loans & Lending" : "Vay & Cho vay",
        icon: HandCoins,
        run: () => navigate("/loans"),
      },
      {
        id: "go-imports",
        group: isEn ? "Navigation" : "Điều hướng",
        label: t("nav.imports"),
        shortcut: "G I",
        icon: FileUp,
        run: () => navigate("/imports"),
      },
      {
        id: "go-budgets",
        group: isEn ? "Navigation" : "Điều hướng",
        label: t("nav.budgets"),
        shortcut: "G B",
        icon: PieChart,
        run: () => navigate("/budgets"),
      },
      {
        id: "go-goals",
        group: isEn ? "Navigation" : "Điều hướng",
        label: t("nav.goals"),
        shortcut: "G G",
        icon: Target,
        run: () => navigate("/goals"),
      },
      {
        id: "go-profile",
        group: isEn ? "Navigation" : "Điều hướng",
        label: t("profile.title"),
        shortcut: "G P",
        icon: User,
        run: () => navigate("/profile"),
      },
      ...(isAdmin
        ? [
            {
              id: "go-admin",
              group: isEn ? "Navigation" : "Điều hướng",
              label: t("nav.admin"),
              icon: Shield,
              run: () => navigate("/admin"),
            },
          ]
        : []),
      {
        id: "toggle-theme",
        group: isEn ? "Preferences" : "Tùy chỉnh",
        label:
          theme === "dark"
            ? isEn
              ? "Switch to Light Mode"
              : "Chuyển sang giao diện Sáng"
            : isEn
              ? "Switch to Dark Mode"
              : "Chuyển sang giao diện Tối",
        icon: theme === "dark" ? Sun : Moon,
        run: () => toggleTheme(),
      },
      {
        id: "toggle-lang",
        group: isEn ? "Preferences" : "Tùy chỉnh",
        label: isEn ? "Switch language to Tiếng Việt" : "Đổi ngôn ngữ sang English",
        icon: Globe,
        run: () => setLang(isEn ? "vi" : "en"),
      },
      {
        id: "toggle-privacy",
        group: isEn ? "Preferences" : "Tùy chỉnh",
        label: hidden
          ? isEn
            ? "Show balances"
            : "Hiện số dư"
          : isEn
            ? "Hide balances (******)"
            : "Ẩn số dư bằng dấu sao (******)",
        shortcut: "Shift+B",
        icon: hidden ? Eye : EyeOff,
        run: () => toggleHidden(),
      },
    ];

    const q = query.trim().toLowerCase();
    const filtered = !q
      ? base
      : base.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.group.toLowerCase().includes(q)
        );

    if (quickTx) {
      const formattedAmt = new Intl.NumberFormat(isEn ? "en-US" : "vi-VN").format(
        quickTx.amount
      );
      filtered.unshift({
        id: "nlp-quick-tx",
        group: isEn ? "Smart entry" : "Nhập nhanh thông minh",
        label: isEn
          ? `Add ${quickTx.type} ${formattedAmt} ₫${quickTx.note ? ` · "${quickTx.note}"` : ""}`
          : `Thêm ${quickTx.type === "income" ? "thu nhập" : "chi tiêu"} ${formattedAmt} ₫${quickTx.note ? ` · "${quickTx.note}"` : ""}`,
        icon: Sparkles,
        highlight: true,
        run: () => {
          const params = new URLSearchParams({
            action: "new",
            type: quickTx.type,
            amount: String(quickTx.amount),
          });
          if (quickTx.note) params.set("note", quickTx.note);
          navigate(`/transactions?${params.toString()}`);
        },
      });
    }

    return filtered;
  }, [isEn, t, isAdmin, theme, hidden, query, quickTx, navigate, toggleTheme, setLang, toggleHidden]);

  const safeIdx = Math.min(selectedIdx, Math.max(0, items.length - 1));

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter" && items[safeIdx]) {
      e.preventDefault();
      items[safeIdx].run();
      setQuery("");
      onClose();
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-overlay px-4 pt-[12vh] backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Command palette" : "Bảng lệnh nhanh"}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel animate-modal-enter w-full max-w-xl overflow-hidden rounded-[20px] border border-border-strong bg-surface-1 shadow-shell"
      >
        {mode === "shortcuts" ? (
          <div className="p-6">
            <div className="flex items-center justify-between border-b border-border-soft pb-3">
              <div className="flex items-center gap-2.5">
                <Keyboard className="size-4.5 text-brand" strokeWidth={2} />
                <h2 className="text-base font-semibold text-ink-primary">
                  {isEn ? "Keyboard Shortcuts" : "Phím tắt điều hướng"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] text-ink-muted hover:bg-surface-hover hover:text-ink-primary"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                { keys: "Ctrl / ⌘ + K", desc: isEn ? "Open Command Palette" : "Mở tìm kiếm & lệnh nhanh" },
                { keys: "N", desc: isEn ? "Record new transaction" : "Ghi giao dịch mới" },
                { keys: "Shift + B", desc: isEn ? "Blur / show all balances" : "Ẩn / hiện toàn bộ số dư" },
                { keys: "G → O", desc: t("nav.dashboard") },
                { keys: "G → T", desc: t("nav.transactions") },
                { keys: "G → A", desc: t("nav.accounts") },
                { keys: "G → I", desc: t("nav.imports") },
                { keys: "G → B", desc: t("nav.budgets") },
                { keys: "G → G", desc: t("nav.goals") },
                { keys: "G → P", desc: t("profile.title") },
                { keys: "?", desc: isEn ? "Show keyboard shortcuts" : "Xem bảng phím tắt" },
              ].map((row) => (
                <div
                  key={row.keys}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-border-soft bg-surface-2 px-3 py-2 text-xs"
                >
                  <span className="text-ink-secondary">{row.desc}</span>
                  <kbd className="rounded-[6px] border border-border bg-surface-1 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-primary">
                    {row.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-border-soft px-4 py-3.5">
              <Search className="size-4.5 shrink-0 text-ink-muted" strokeWidth={2} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIdx(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder={
                  isEn
                    ? 'Jump to page, or type "spend 50k lunch"…'
                    : 'Tìm trang, thao tác, hoặc gõ "chi 50k ăn trưa"…'
                }
                className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
              />
              <kbd className="hidden rounded-[6px] border border-border bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-ink-muted sm:inline-block">
                ESC
              </kbd>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-muted">
                  {isEn ? "No matching commands." : "Không tìm thấy lệnh phù hợp."}
                </p>
              ) : (
                <ul role="listbox" className="space-y-1">
                  {items.map((item, idx) => {
                    const Icon = item.icon;
                    const active = idx === safeIdx;
                    return (
                      <li key={item.id} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onMouseEnter={() => setSelectedIdx(idx)}
                          onClick={() => {
                            item.run();
                            setQuery("");
                            onClose();
                          }}
                          className={[
                            "flex w-full cursor-pointer items-center justify-between gap-3 rounded-[10px] px-3 py-2.5 text-left text-[13px] font-medium transition-colors",
                            active
                              ? "bg-brand-soft text-ink-primary ring-1 ring-brand-border"
                              : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
                          ].join(" ")}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={[
                                "size-4 shrink-0",
                                item.highlight || active ? "text-brand" : "text-ink-muted",
                              ].join(" ")}
                              strokeWidth={1.9}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[11px] text-ink-muted">{item.group}</span>
                            {item.shortcut && (
                              <kbd className="rounded-[6px] border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
                                {item.shortcut}
                              </kbd>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border-soft bg-surface-2/70 px-4 py-2 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Command className="size-3" />
                {isEn ? "Use ↑↓ to navigate, Enter to run" : "Dùng ↑↓ để chọn, Enter để chạy"}
              </span>
              <span>{isEn ? "Press ? for shortcuts" : "Nhấn ? xem phím tắt"}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
