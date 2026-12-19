import { motion } from "motion/react";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  VIEWPORT_ONCE,
  cardReveal,
  fadeUp,
  staggerContainer,
} from "../motionPresets";
import {
  AnimatedIncomeExpenseChart,
  AnimatedMiniSankey,
  AnimatedNetWorthChart,
  AnimatedSpendingDonut,
} from "./AnimatedDemoCharts";

export default function VisualizationShowcaseSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";

  return (
    <section
      id="visual-showcase"
      className="border-b border-border bg-canvas py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="mx-auto max-w-2xl text-center"
        >
          <motion.p
            variants={fadeUp}
            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-700"
          >
            {isEn ? "Visual analytics" : "Trực quan hóa tài chính"}
          </motion.p>
          <motion.h2
            variants={fadeUp}
            className="mt-3 font-editorial text-[30px] font-medium leading-[1.16] tracking-[-0.024em] text-ink-primary sm:text-[42px]"
          >
            {isEn
              ? "Understand where every đồng goes"
              : "Hiểu rõ từng dòng tiền vào và ra"}
          </motion.h2>
          <motion.p
            variants={fadeUp}
            className="mx-auto mt-3 max-w-[54ch] text-[15px] leading-relaxed text-ink-secondary"
          >
            {isEn
              ? "Every chart below uses illustrative sample data to demonstrate how FINP turns raw transactions into calm, actionable insight."
              : "Bốn biểu đồ dưới đây sử dụng dữ liệu minh họa để cho thấy cách FINP biến sổ giao dịch hàng ngày thành góc nhìn dễ hiểu."}
          </motion.p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-2"
        >
          {/* 1. Net Worth Trend */}
          <motion.article
            variants={cardReveal}
            className="rounded-[18px] border border-border bg-surface-1 p-5 shadow-2xs sm:p-6"
          >
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-card-title text-ink-primary">
                  {isEn ? "Net Worth Trend" : "Xu hướng tài sản ròng"}
                </h3>
                <p className="text-xs text-ink-muted">
                  {isEn ? "Demo snapshot · VND" : "Số liệu minh họa · VND"}
                </p>
              </div>
              <span className="font-technical text-xs font-semibold text-income">
                +13,6%
              </span>
            </div>
            <AnimatedNetWorthChart height={190} />
          </motion.article>

          {/* 2. Income vs Expense Bars */}
          <motion.article
            variants={cardReveal}
            className="rounded-[18px] border border-border bg-surface-1 p-5 shadow-2xs sm:p-6"
          >
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-card-title text-ink-primary">
                  {isEn ? "Income vs. Expenses" : "So sánh thu nhập & chi tiêu"}
                </h3>
                <p className="text-xs text-ink-muted">
                  {isEn ? "6-month illustrative rhythm" : "Nhịp 6 tháng minh họa (triệu ₫)"}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-ink-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-income" aria-hidden="true" />
                  {isEn ? "Income" : "Thu"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-expense" aria-hidden="true" />
                  {isEn ? "Expense" : "Chi"}
                </span>
              </div>
            </div>
            <AnimatedIncomeExpenseChart />
          </motion.article>

          {/* 3. Spending Donut */}
          <motion.article
            variants={cardReveal}
            className="rounded-[18px] border border-border bg-surface-1 p-5 shadow-2xs sm:p-6"
          >
            <div className="mb-4">
              <h3 className="text-card-title text-ink-primary">
                {isEn ? "Spending Breakdown" : "Cơ cấu chi tiêu theo danh mục"}
              </h3>
              <p className="text-xs text-ink-muted">
                {isEn ? "Progressive ring reveal · Sample data" : "Dữ liệu minh họa · Tỷ trọng tháng"}
              </p>
            </div>
            <AnimatedSpendingDonut isEn={isEn} />
          </motion.article>

          {/* 4. Cash Flow Sankey */}
          <motion.article
            variants={cardReveal}
            className="rounded-[18px] border border-border bg-surface-1 p-5 shadow-2xs sm:p-6"
          >
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-card-title text-ink-primary">
                  {isEn ? "Cash Flow Sankey" : "Sơ đồ dòng tiền (Sankey)"}
                </h3>
                <p className="text-xs text-ink-muted">
                  {isEn ? "Income → Surplus & categories" : "Nguồn thu → Thặng dư & danh mục chi"}
                </p>
              </div>
              <span className="font-technical text-[11px] font-medium text-brand-700">
                {isEn ? "Demo flow" : "Dòng mẫu"}
              </span>
            </div>
            <AnimatedMiniSankey isEn={isEn} />
          </motion.article>
        </motion.div>
      </div>
    </section>
  );
}
