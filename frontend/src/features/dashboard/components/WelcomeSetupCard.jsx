import { useState } from "react";
import { ArrowLeftRight, PieChart, Sparkles, Target, X } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

const WELCOME_STORAGE_KEY = "pf_welcome_setup_done";

function isWelcomeDismissed() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(WELCOME_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

/**
 * Optional, skippable frontend-only welcome personalization card.
 * Never blocks Dashboard, never collects financial facts, never calls backend API.
 */
export default function WelcomeSetupCard({ onSelectFocus }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [dismissed, setDismissed] = useState(isWelcomeDismissed);

  if (dismissed) return null;

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  const options = [
    {
      id: "cashflow",
      icon: ArrowLeftRight,
      order: ["analytics", "activity", "insights", "planning", "heatmap", "upcoming"],
      title: isEn ? "Cashflow & Transactions" : "Dòng tiền & Giao dịch",
      desc: isEn
        ? "Highlight monthly cashflow chart and recent entries first."
        : "Ưu tiên biểu đồ dòng tiền và giao dịch gần đây lên trên.",
    },
    {
      id: "budget",
      icon: PieChart,
      order: ["insights", "planning", "analytics", "activity", "upcoming", "heatmap"],
      title: isEn ? "Monthly Budget Control" : "Kiểm soát Ngân sách",
      desc: isEn
        ? "Keep budget health and smart insights front and center."
        : "Đưa tiến độ ngân sách và điểm đáng chú ý lên vị trí đầu tiên.",
    },
    {
      id: "goals",
      icon: Target,
      order: ["planning", "analytics", "insights", "activity", "upcoming", "heatmap"],
      title: isEn ? "Savings Goals" : "Mục tiêu Tiết kiệm",
      desc: isEn
        ? "Focus on goal progress and long-term accumulation."
        : "Tập trung vào tiến độ tích lũy và mục tiêu tiết kiệm.",
    },
  ];

  return (
    <section
      aria-label={isEn ? "Quick workspace focus" : "Tùy chọn trọng tâm hiển thị"}
      className="rounded-[16px] border border-brand-border bg-brand-soft/60 p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-brand-border bg-surface-1 text-brand">
            <Sparkles className="size-4" strokeWidth={2} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              {isEn
                ? "What would you like to focus on first?"
                : "Bạn muốn ưu tiên theo dõi mục nào trước trên Tổng quan?"}
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {isEn
                ? "Optional — arranges your Dashboard layout locally on this browser. You can change or skip anytime."
                : "Tùy chọn — chỉ sắp xếp bố cục Tổng quan trên trình duyệt này. Bạn có thể bỏ qua hoặc đổi bất cứ lúc nào."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label={isEn ? "Skip setup" : "Bỏ qua"}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] px-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-1 hover:text-ink-primary"
        >
          <span>{isEn ? "Skip" : "Bỏ qua"}</span>
          <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {options.map((opt) => {
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onSelectFocus?.(opt.order);
                dismiss();
              }}
              className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-border bg-surface-1 p-3.5 text-left transition-colors hover:border-brand hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-border-focus"
            >
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-soft text-brand">
                <Icon className="size-4" strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-ink-primary">{opt.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{opt.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
