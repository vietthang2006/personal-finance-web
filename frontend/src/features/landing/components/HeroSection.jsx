import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  BarChart3,
  LayoutDashboard,
  PieChart,
  ShieldCheck,
  Target,
  Wallet,
} from "lucide-react";
import { BrandLogo } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  FINP_EASE,
  FINP_SPRING,
  fadeUp,
  productFrameReveal,
  staggerContainer,
} from "../motionPresets";
import {
  SHOWCASE_ACCOUNTS,
  SHOWCASE_GOALS,
} from "../demoShowcaseData";
import {
  AnimatedMiniSankey,
  AnimatedNetWorthChart,
} from "./AnimatedDemoCharts";

function MiniSparkline({ points, positive = true }) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = Math.max(1, max - min);
  const w = 72;
  const h = 24;
  const d = points
    .map((p, i) => {
      const x = (i / Math.max(1, points.length - 1)) * w;
      const y = h - 3 - ((p - min) / range) * (h - 6);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-6 w-[72px] shrink-0 overflow-visible">
      <path
        d={d}
        fill="none"
        stroke={positive ? "var(--color-income)" : "var(--color-expense)"}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function HeroSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState("overview");

  const heroRef = useRef(null);
  const bgVideoRef = useRef(null);
  const [blobVideoUrl, setBlobVideoUrl] = useState("/videos/finp-product-walkthrough.webm");

  // Load video into memory once as a Blob URL so looping never triggers HTTP Range re-fetch spinners
  useEffect(() => {
    if (shouldReduceMotion || typeof window === "undefined") return undefined;
    let revokedUrl = "";
    const controller = new AbortController();

    fetch("/videos/finp-product-walkthrough.webm", { signal: controller.signal })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob) return;
        revokedUrl = URL.createObjectURL(blob);
        setBlobVideoUrl(revokedUrl);
      })
      .catch(() => {
        // Silently fall back to direct src path
      });

    return () => {
      controller.abort();
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [shouldReduceMotion]);

  // Naturally auto-play ambient background video when hero is in view, pause when scrolled away
  useEffect(() => {
    const videoEl = bgVideoRef.current;
    const sectionEl = heroRef.current;
    if (!videoEl || !sectionEl || shouldReduceMotion) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const inView = entries.some((entry) => entry.isIntersecting);
        if (inView) {
          videoEl.play().catch(() => {});
        } else {
          videoEl.pause();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(sectionEl);
    return () => observer.disconnect();
  }, [shouldReduceMotion, blobVideoUrl]);

  // Seamless loop slightly before EOF so Chrome never displays a buffering spinner at the seam
  function handleSeamlessTimeUpdate(e) {
    const el = e.currentTarget;
    if (el.duration > 1 && el.currentTime >= el.duration - 0.18) {
      el.currentTime = 0;
      el.play().catch(() => {});
    }
  }

  const frameWrapperRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: frameWrapperRef,
    offset: ["start end", "end start"],
  });

  // Gentle scroll-linked depth without scroll hijacking
  const frameY = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    shouldReduceMotion ? [0, 0, 0] : [22, 0, -18]
  );
  const frameScale = useTransform(
    scrollYProgress,
    [0, 0.4, 1],
    shouldReduceMotion ? [1, 1, 1] : [0.975, 1, 0.99]
  );

  const previewTabs = [
    { id: "overview", icon: LayoutDashboard, label: isEn ? "Overview" : "Tổng quan" },
    { id: "wallets", icon: Wallet, label: isEn ? "Wallets & Assets" : "Ví & tài sản" },
    { id: "cashflow", icon: BarChart3, label: isEn ? "Cash Flow" : "Dòng tiền" },
    { id: "goals", icon: Target, label: isEn ? "Goals" : "Mục tiêu" },
  ];

  return (
    <section id="top" ref={heroRef} className="relative border-b border-border bg-canvas">
      {/* 1. Full-Bleed Crisp Video Banner (100% sharp, ZERO blur) + Lower-Left Callout Card */}
      <div className="relative min-h-[72vh] w-full overflow-hidden sm:min-h-[78vh] lg:min-h-[84vh]">
        {!shouldReduceMotion ? (
          <video
            ref={bgVideoRef}
            src={blobVideoUrl}
            poster="/images/finp-product-walkthrough-poster.png"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onTimeUpdate={handleSeamlessTimeUpdate}
            aria-label={isEn ? "FINP product walkthrough video" : "Video giới thiệu ứng dụng FINP thực tế"}
            className="absolute inset-0 h-full w-full transform-gpu object-cover object-top will-change-transform"
          />
        ) : (
          <img
            src="/images/finp-product-walkthrough-poster.png"
            alt={isEn ? "FINP product walkthrough preview" : "Ảnh xem trước ứng dụng FINP"}
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        )}

        {/* Very subtle bottom vignette solely to anchor the floating card & edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/25 to-transparent"
        />

        {/* Floating Lower-Left Editorial Callout Card (pinned snugly to bottom-left corner) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-start p-4 sm:p-6 lg:p-8">
          <motion.div
            variants={staggerContainer}
            initial={shouldReduceMotion ? "visible" : "hidden"}
            animate="visible"
            className="pointer-events-auto w-full max-w-[390px] rounded-[16px] border border-border/80 bg-surface-1/94 p-5 shadow-shell backdrop-blur-md sm:p-6"
          >
            <motion.h1
              variants={fadeUp}
              className="font-editorial text-[24px] font-medium leading-[1.18] tracking-[-0.025em] text-ink-primary sm:text-[28px]"
            >
              {isEn
                ? "The modern way to manage money"
                : "Cách hiện đại để làm chủ tài chính"}
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="mt-1.5 font-editorial text-[15px] italic text-brand-700 sm:text-[16px]"
            >
              {isEn ? "“Discipline is strength.”" : "“Kỷ luật là sức mạnh.”"}
            </motion.p>

            <motion.p
              variants={fadeUp}
              className="mt-2 text-[13.5px] leading-relaxed text-ink-secondary"
            >
              {isEn
                ? "Budget, track your progress, and plan for the future — all in one calm FINP app."
                : "Lập ngân sách, theo dõi tiến độ và xây dựng kế hoạch cho tương lai — tất cả trong một ứng dụng FINP gọn gàng."}
            </motion.p>

            <motion.div variants={fadeUp} className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="group inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-[var(--color-brand-ink)] shadow-xs transition-[background-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-sm"
              >
                <span>{isEn ? "Build better money habits" : "Bắt đầu quản lý ngay"}</span>
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* 2. Below Banner: Normal Centered Interactive 4-Tab Product Showcase */}
      <div className="relative mx-auto max-w-[1280px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-brand-700">
            <ShieldCheck className="size-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn ? "Interactive preview" : "Bản xem trước tương tác"}
            </span>
          </div>
          <h2 className="mt-4 font-editorial text-[30px] font-medium leading-[1.16] tracking-[-0.024em] text-ink-primary sm:text-[42px]">
            {isEn
              ? "A clearer view of your money"
              : "Trung tâm rõ ràng cho mọi đồng tiền"}
          </h2>
          <p className="mx-auto mt-3 max-w-[54ch] text-[15px] leading-relaxed text-ink-secondary">
            {isEn
              ? "Switch tabs below to explore how FINP organizes wallets, cash flow, and savings goals."
              : "Chuyển đổi các tab bên dưới để khám phá cách FINP sắp xếp ví tiền, dòng tiền và mục tiêu tiết kiệm."}
          </p>
        </div>

        {/* Centered Interactive 4-Tab Product Showcase */}
        <div ref={frameWrapperRef} className="relative mt-10 sm:mt-12">
          <motion.div
            variants={productFrameReveal}
            initial={shouldReduceMotion ? "visible" : "hidden"}
            animate="visible"
            style={{ y: frameY, scale: frameScale }}
            className="overflow-hidden rounded-[20px] border border-border bg-surface-1 shadow-shell"
          >
            {/* Top Window / Demo Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft bg-surface-2/80 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="size-2.5 rounded-full bg-border-strong" />
                  <span className="size-2.5 rounded-full bg-border-strong" />
                  <span className="size-2.5 rounded-full bg-border-strong" />
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-brand-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-brand-700">
                  <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                  <span>
                    {isEn
                      ? "Illustrative demo data"
                      : "Dữ liệu minh họa · Không liên kết tài khoản thật"}
                  </span>
                </span>
              </div>

              {/* Animated Product Preview Tabs (layoutId pill) */}
              <div
                role="tablist"
                aria-label={isEn ? "Product showcase views" : "Chế độ xem minh họa sản phẩm"}
                className="flex flex-wrap items-center gap-1"
              >
                {previewTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={[
                        "relative inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "font-semibold text-brand-700"
                          : "text-ink-secondary hover:text-ink-primary",
                      ].join(" ")}
                    >
                      {active && (
                        <motion.span
                          layoutId="hero-preview-active-tab"
                          transition={FINP_SPRING}
                          className="absolute inset-0 rounded-[8px] border border-brand-border bg-brand-soft"
                          aria-hidden="true"
                        />
                      )}
                      <Icon className="relative z-10 size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Inside Realistic FINP App Shell */}
            <div className="grid min-h-[410px] grid-cols-1 lg:grid-cols-[200px_1fr]">
              {/* Mini Sidebar (Desktop) */}
              <aside className="hidden flex-col border-r border-border-soft bg-surface-alt px-3 py-4 lg:flex">
                <div className="mb-5 px-2">
                  <BrandLogo size="sm" />
                </div>
                <nav className="space-y-1 text-xs" aria-hidden="true">
                  {[
                    { id: "overview", icon: LayoutDashboard, label: isEn ? "Overview" : "Tổng quan" },
                    { id: "wallets", icon: Wallet, label: isEn ? "Accounts" : "Ví & thẻ" },
                    { id: "cashflow", icon: BarChart3, label: isEn ? "Cash Flow" : "Báo cáo" },
                    { id: "goals", icon: Target, label: isEn ? "Goals" : "Mục tiêu" },
                    { id: "budgets", icon: PieChart, label: isEn ? "Budgets" : "Ngân sách" },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isAct = activeTab === item.id;
                    const selectable = item.id !== "budgets";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!selectable}
                        onClick={() => selectable && setActiveTab(item.id)}
                        className={[
                          "flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left transition-colors",
                          isAct
                            ? "bg-brand-soft font-semibold text-brand-700"
                            : selectable
                              ? "cursor-pointer text-ink-secondary hover:bg-surface-hover hover:text-ink-primary"
                              : "cursor-default text-ink-muted",
                        ].join(" ")}
                      >
                        <Icon className="size-3.5 shrink-0" strokeWidth={1.85} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </aside>

              {/* Main Preview Stage with AnimatePresence */}
              <div className="p-5 sm:p-6">
                <AnimatePresence mode="wait">
                  {activeTab === "overview" && (
                    <motion.div
                      key="tab-overview"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: FINP_EASE }}
                      className="space-y-5"
                    >
                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                            {isEn ? "Net Worth" : "Tổng tài sản ròng"}
                          </p>
                          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                            <span className="text-financial-value text-[28px] text-ink-primary sm:text-[34px]">
                              184.500.000 ₫
                            </span>
                            <span className="font-technical text-xs font-medium text-income">
                              ↑ +22.100.000 ₫ (+13,6%)
                            </span>
                          </div>
                        </div>
                        <span className="rounded-[8px] border border-border bg-surface-2 px-3 py-1 font-technical text-[11px] text-ink-secondary">
                          01/11 → 15/12/2026
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.55fr_1fr]">
                        <div className="rounded-[12px] border border-border-soft bg-surface-alt p-3 sm:p-4">
                          <AnimatedNetWorthChart height={185} />
                        </div>

                        <div className="space-y-3 rounded-[12px] border border-border-soft bg-surface-alt p-4">
                          <p className="text-xs font-semibold text-ink-primary">
                            {isEn ? "Summary" : "Cơ cấu tài sản"}
                          </p>
                          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-3">
                            <div className="h-full bg-brand" style={{ width: "61%" }} />
                            <div className="h-full bg-[var(--chart-2)]" style={{ width: "26%" }} />
                            <div className="h-full bg-[var(--chart-3)]" style={{ width: "13%" }} />
                          </div>
                          <ul className="space-y-2 pt-1 text-xs">
                            <li className="flex justify-between gap-2">
                              <span className="text-ink-secondary">
                                {isEn ? "Savings" : "Tiết kiệm VND"}
                              </span>
                              <span className="font-technical font-medium text-ink-primary">
                                112.000.000 ₫
                              </span>
                            </li>
                            <li className="flex justify-between gap-2">
                              <span className="text-ink-secondary">
                                {isEn ? "Checking" : "Ngân hàng thanh toán"}
                              </span>
                              <span className="font-technical font-medium text-ink-primary">
                                48.200.000 ₫
                              </span>
                            </li>
                            <li className="flex justify-between gap-2">
                              <span className="text-ink-secondary">
                                {isEn ? "Foreign FX" : "Ví ngoại tệ USD"}
                              </span>
                              <span className="font-technical font-medium text-ink-primary">
                                ≈ 30.500.000 ₫
                              </span>
                            </li>
                            <li className="flex justify-between gap-2 border-t border-border-soft pt-2">
                              <span className="text-ink-secondary">
                                {isEn ? "Credit Card Debt" : "Dư nợ thẻ tín dụng"}
                              </span>
                              <span className="font-technical font-medium text-expense">
                                −6.200.000 ₫
                              </span>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === "wallets" && (
                    <motion.div
                      key="tab-wallets"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: FINP_EASE }}
                      className="space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-card-title text-ink-primary">
                          {isEn ? "Accounts & Multi-currency" : "Ví, tài khoản & thẻ tín dụng"}
                        </h3>
                        <span className="font-technical text-xs text-ink-muted">
                          VCB FX · 4 ví mẫu
                        </span>
                      </div>
                      <div className="divide-y divide-border-soft rounded-[12px] border border-border-soft bg-surface-alt">
                        {SHOWCASE_ACCOUNTS.map((acc) => (
                          <div
                            key={acc.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                          >
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-semibold text-ink-primary">
                                {acc.name}
                              </p>
                              <p className="text-xs text-ink-muted">
                                {isEn ? acc.subEn : acc.subVi}
                              </p>
                            </div>
                            <div className="flex items-center gap-5">
                              <MiniSparkline
                                points={acc.spark}
                                positive={acc.kind === "asset"}
                              />
                              <div className="text-right">
                                <p
                                  className={[
                                    "font-technical text-[13.5px] font-semibold",
                                    acc.kind === "liability"
                                      ? "text-expense"
                                      : "text-ink-primary",
                                  ].join(" ")}
                                >
                                  {acc.balance}
                                </p>
                                <p className="text-[11px] text-ink-muted">{acc.delta}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {activeTab === "cashflow" && (
                    <motion.div
                      key="tab-cashflow"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: FINP_EASE }}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-card-title text-ink-primary">
                            {isEn ? "Monthly Cash Flow Sankey" : "Sơ đồ dòng tiền minh họa"}
                          </h3>
                          <p className="text-xs text-ink-muted">
                            {isEn
                              ? "How 36M income flows into savings and expenses."
                              : "Tổng thu 36 Tr phân bổ sang thặng dư và các nhóm chi tiêu."}
                          </p>
                        </div>
                        <span className="rounded-full border border-income-border bg-income-bg px-2.5 py-0.5 text-[11px] font-semibold text-income">
                          {isEn ? "Surplus +19.55M" : "Thặng dư +19,55 Tr"}
                        </span>
                      </div>
                      <div className="rounded-[12px] border border-border-soft bg-surface-alt p-4">
                        <AnimatedMiniSankey isEn={isEn} />
                      </div>
                    </motion.div>
                  )}

                  {activeTab === "goals" && (
                    <motion.div
                      key="tab-goals"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: FINP_EASE }}
                      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
                    >
                      {SHOWCASE_GOALS.map((g) => (
                        <div
                          key={g.id}
                          className="overflow-hidden rounded-[14px] border border-border-soft bg-surface-alt"
                        >
                          <div className={`h-16 bg-gradient-to-r ${g.accent} p-3 flex items-end`}>
                            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur-xs">
                              {isEn ? g.badgeEn : g.badgeVi}
                            </span>
                          </div>
                          <div className="space-y-2 p-3.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-ink-primary">
                                {isEn ? g.titleEn : g.titleVi}
                              </span>
                              <span className="font-technical font-semibold text-brand-700">
                                {g.pct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 0.55, ease: FINP_EASE }}
                                style={{ width: `${g.pct}%`, transformOrigin: "left" }}
                                className="h-full rounded-full bg-brand"
                              />
                            </div>
                            <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                              <span>{g.amountVi}</span>
                              <span>{g.targetVi}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
