import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowRight, FileSpreadsheet, PieChart, Target, Wallet } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { SHOWCASE_GOALS } from "../demoShowcaseData";
import {
  FINP_EASE,
  VIEWPORT_ONCE,
  cardReveal,
  fadeUp,
  staggerContainer,
} from "../motionPresets";

const STORY_KEYS = ["track", "budget", "import", "plan"];

export default function FeatureStorytellingSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const shouldReduceMotion = useReducedMotion();
  const [activeKey, setActiveKey] = useState("plan");
  const [userLocked, setUserLocked] = useState(false);

  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 75%", "end 35%"],
  });

  // Subtle vertical drift on center stack as the user scrolls through
  const stackY = useTransform(
    scrollYProgress,
    [0, 1],
    shouldReduceMotion ? [0, 0] : [26, -26]
  );

  // Sync active story beat gently with scroll progress unless user clicked manually
  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (shouldReduceMotion || userLocked) return;
    if (latest < 0.25) setActiveKey("track");
    else if (latest < 0.52) setActiveKey("budget");
    else if (latest < 0.78) setActiveKey("import");
    else setActiveKey("plan");
  });

  const beats = {
    track: {
      eyebrow: isEn ? "TRACK" : "THEO DÕI",
      title: isEn ? "Know where you stand" : "Nắm rõ toàn cảnh tài sản",
      body: isEn
        ? "See every cash wallet, bank account, foreign-currency balance, and credit card debt grouped clearly in one calm ledger."
        : "Tổng hợp ví tiền mặt, tài khoản ngân hàng, ngoại tệ và dư nợ thẻ tín dụng theo từng nhóm rõ ràng trên một bảng điều khiển duy nhất.",
      ctaLabel: isEn ? "Explore accounts" : "Xem tính năng ví",
      icon: Wallet,
      to: "/register",
    },
    budget: {
      eyebrow: isEn ? "BUDGET" : "NGÂN SÁCH",
      title: isEn ? "Budgeting that fits your life" : "Kiểm soát chi tiêu chủ động",
      body: isEn
        ? "Set monthly, quarterly, or custom cycles with per-category limits and early warning thresholds before you overspend."
        : "Thiết lập chu kỳ tháng, quý hoặc tùy chỉnh kèm hạn mức từng danh mục và cảnh báo sớm khi chi tiêu chạm ngưỡng.",
      ctaLabel: isEn ? "Try planner" : "Thử lập kế hoạch",
      icon: PieChart,
      href: "#playground",
    },
    import: {
      eyebrow: isEn ? "IMPORT & FX" : "SAO KÊ & TỶ GIÁ",
      title: isEn ? "Local statement parsing" : "Nhập sao kê gọn nhẹ, riêng tư",
      body: isEn
        ? "Upload Excel/CSV exports from VCB, Techcombank, BIDV, or VietinBank. FINP parses columns right in your browser before previewing."
        : "Đọc trực tiếp sao kê Excel/CSV từ VCB, Techcombank, BIDV, VietinBank ngay trên trình duyệt trước khi xem trước và xác nhận.",
      ctaLabel: isEn ? "Learn how it works" : "Xem cơ chế lọc",
      icon: FileSpreadsheet,
      href: "#bank-privacy",
    },
    plan: {
      eyebrow: isEn ? "PLAN" : "LẬP KẾ HOẠCH",
      title: isEn ? "Set goals (and reach them)" : "Đặt mục tiêu rõ ràng & bền bỉ",
      body: isEn
        ? "From building an emergency fund to planning a big trip — track progress, monthly targets, and atomic contributions effortlessly."
        : "Từ quỹ dự phòng 6 tháng đến chuyến du lịch hay mua laptop mới — theo dõi tiến độ, mức góp hàng tháng và lịch sử tích lũy minh bạch.",
      ctaLabel: isEn ? "Start planning" : "Tạo mục tiêu đầu tiên",
      icon: Target,
      to: "/register",
    },
  };

  function handleSelectBeat(key) {
    setUserLocked(true);
    setActiveKey(key);
  }

  function renderBeatCard(key) {
    const beat = beats[key];
    const isActive = activeKey === key;
    const Icon = beat.icon;

    const ctaEl = beat.to ? (
      <Link
        to={beat.to}
        className={[
          "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors",
          isActive
            ? "bg-brand text-[var(--color-brand-ink)] hover:bg-brand-hover"
            : "bg-brand/15 text-brand-700 hover:bg-brand/25",
        ].join(" ")}
      >
        <span>{beat.ctaLabel}</span>
        <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
      </Link>
    ) : (
      <a
        href={beat.href}
        className={[
          "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors",
          isActive
            ? "bg-brand text-[var(--color-brand-ink)] hover:bg-brand-hover"
            : "bg-brand/15 text-brand-700 hover:bg-brand/25",
        ].join(" ")}
      >
        <span>{beat.ctaLabel}</span>
        <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
      </a>
    );

    return (
      <motion.div
        key={key}
        role="button"
        tabIndex={0}
        onClick={() => handleSelectBeat(key)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleSelectBeat(key);
          }
        }}
        animate={
          shouldReduceMotion
            ? undefined
            : {
                opacity: isActive ? 1 : 0.62,
                scale: isActive ? 1 : 0.985,
              }
        }
        transition={{ duration: 0.35, ease: FINP_EASE }}
        className={[
          "cursor-pointer rounded-[18px] p-6 text-left transition-[background-color,box-shadow,border-color] duration-300",
          isActive
            ? "border border-border bg-surface-1 shadow-card"
            : "border border-transparent bg-transparent hover:bg-surface-1/50",
        ].join(" ")}
      >
        <div className="flex items-center gap-2">
          <Icon
            className={[
              "size-3.5",
              isActive ? "text-brand" : "text-ink-muted",
            ].join(" ")}
            strokeWidth={2}
            aria-hidden="true"
          />
          <p
            className={[
              "text-[11px] font-semibold uppercase tracking-[0.09em]",
              isActive ? "text-brand-700" : "text-ink-muted",
            ].join(" ")}
          >
            {beat.eyebrow}
          </p>
        </div>
        <h3 className="mt-2.5 text-[20px] font-semibold leading-snug tracking-[-0.015em] text-ink-primary">
          {beat.title}
        </h3>
        <p className="mt-2.5 text-[14px] leading-relaxed text-ink-secondary">
          {beat.body}
        </p>
        <div className="mt-5">{ctaEl}</div>
      </motion.div>
    );
  }

  return (
    <section
      id="features"
      ref={sectionRef}
      className="relative overflow-hidden border-b border-border bg-bg-subtle/75 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        {/* Centered Section Intro */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="mx-auto max-w-5xl text-center"
        >
          <motion.p
            variants={fadeUp}
            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-700"
          >
            {isEn ? "All-in-one personal finance" : "Tất cả trong một ứng dụng"}
          </motion.p>
          <motion.h2
            variants={fadeUp}
            className="mt-3 font-editorial text-[28px] font-medium leading-[1.15] tracking-[-0.025em] text-ink-primary sm:text-[38px] lg:whitespace-nowrap lg:text-[42px]"
          >
            {isEn
              ? "Everything you need, all in one place"
              : "Mọi thứ bạn cần, trong một không gian duy nhất"}
          </motion.h2>
          <motion.p
            variants={fadeUp}
            className="mx-auto mt-3.5 max-w-4xl text-[15px] leading-relaxed text-ink-secondary lg:whitespace-nowrap"
          >
            {isEn
              ? "Track balances, sanitize bank statements locally, control monthly spending, and reach savings goals step by step."
              : "Theo dõi ví tiền, lọc sao kê an toàn, kiểm soát ngân sách tháng và tiến gần hơn đến từng mục tiêu tiết kiệm mỗi ngày."}
          </motion.p>
        </motion.div>

        {/* Signature 3-Column Composition (Monarch Reference Principle) */}
        <div className="mt-14 grid grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_340px_1fr] lg:gap-10">
          {/* Left Column: Track & Budget */}
          <div className="space-y-6">
            {renderBeatCard("track")}
            {renderBeatCard("budget")}
          </div>

          {/* Center Column: Vertical Stack of Art-Directed Product / Goal Cards */}
          <motion.div
            style={{ y: stackY }}
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            className="mx-auto w-full max-w-[360px] space-y-4 lg:max-w-none"
          >
            {SHOWCASE_GOALS.map((card) => {
              const isCardActive = activeKey === card.storyKey;
              return (
                <motion.button
                  key={card.id}
                  type="button"
                  variants={cardReveal}
                  onClick={() => handleSelectBeat(card.storyKey)}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : {
                          scale: isCardActive ? 1.03 : 0.96,
                          opacity: isCardActive ? 1 : 0.72,
                        }
                  }
                  transition={{ duration: 0.36, ease: FINP_EASE }}
                  className={[
                    "group block w-full cursor-pointer overflow-hidden rounded-[16px] border bg-surface-1 text-left transition-shadow duration-300",
                    isCardActive
                      ? "border-brand-border shadow-card-hover"
                      : "border-border shadow-2xs hover:border-border-strong",
                  ].join(" ")}
                >
                  {/* Visual header banner */}
                  <div
                    className={`relative flex h-20 items-end justify-between bg-gradient-to-br ${card.accent} px-4 py-3`}
                  >
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur-xs">
                      {isEn ? card.badgeEn : card.badgeVi}
                    </span>
                    <span className="font-technical text-xs font-semibold text-white/90">
                      {card.pct}%
                    </span>
                  </div>

                  {/* Card body + progress */}
                  <div className="space-y-2 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-[14px] font-semibold text-ink-primary">
                        {isEn ? card.titleEn : card.titleVi}
                      </p>
                      <span className="shrink-0 font-technical text-xs font-semibold text-ink-primary">
                        {card.amountVi}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={VIEWPORT_ONCE}
                        transition={{ duration: 0.65, ease: FINP_EASE }}
                        style={{
                          width: `${card.pct}%`,
                          transformOrigin: "left",
                        }}
                        className="h-full rounded-full bg-brand"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                      <span>{isEn ? card.metaEn : card.metaVi}</span>
                      <span className="font-technical">{card.targetVi}</span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
            <p className="pt-1 text-center text-[11px] text-ink-muted">
              {isEn
                ? "Illustrative demo cards · Click any card to inspect"
                : "Thẻ minh họa · Nhấn vào từng thẻ để xem tính năng tương ứng"}
            </p>
          </motion.div>

          {/* Right Column: Import & FX + Plan */}
          <div className="space-y-6">
            {renderBeatCard("import")}
            {renderBeatCard("plan")}
          </div>
        </div>

        {/* Accessible quick switcher pills for keyboard & mobile */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2 lg:hidden">
          {STORY_KEYS.map((key) => {
            const active = activeKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectBeat(key)}
                className={[
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "border-brand-border bg-brand-soft text-brand-700"
                    : "border-border bg-surface-1 text-ink-secondary",
                ].join(" ")}
              >
                {beats[key].eyebrow}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
