import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calculator } from "lucide-react";
import { RadialGauge } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";

const PRESETS = [
  { id: "emergency", vi: "Quỹ khẩn cấp", en: "Emergency fund", amount: 60_000_000, months: 12 },
  { id: "travel", vi: "Du lịch Nhật Bản", en: "Japan trip", amount: 35_000_000, months: 10 },
  { id: "laptop", vi: "Mua Laptop mới", en: "New Laptop", amount: 28_000_000, months: 7 },
];

export default function SavingsCalculatorWidget() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [target, setTarget] = useState(60_000_000);
  const [months, setMonths] = useState(12);
  const [savedNow, setSavedNow] = useState(15_000_000);

  const remaining = Math.max(0, target - savedNow);
  const monthly = months > 0 ? Math.ceil(remaining / months) : remaining;
  const pct = target > 0 ? Math.min(100, (savedNow / target) * 100) : 0;

  return (
    <section
      id="calculator"
      className="border-y border-border-soft bg-surface/65 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-none border border-border-strong/55 bg-shell shadow-shell">
          {/* Header Band 2 tầng kiểu MoMo × Brunswick */}
          <div className="card-tier-header flex flex-wrap items-center justify-between gap-3 px-6 py-4 sm:px-8">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-[#4FF2BF] uppercase">
              <Calculator className="size-4" strokeWidth={2} />
              <span>
                {isEn ? "INTERACTIVE GOAL SIMULATOR" : "BẢNG TÍNH THỬ MỤC TIÊU TÍCH LŨY"}
              </span>
            </div>
            <span className="font-mono text-xs text-[#A5D9C7]">
              {isEn ? "NO SIGN-UP REQUIRED" : "TƯƠNG TÁC TRỰC TIẾP · KHÔNG CẦN ĐĂNG NHẬP"}
            </span>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:p-10">
            {/* Bên trái: Điều khiển tương tác */}
            <div className="space-y-5 lg:col-span-7">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-[-0.01em] text-ink-primary sm:text-4xl">
                  {isEn
                    ? "How much should you set aside each month?"
                    : "Cần tích lũy bao nhiêu mỗi tháng để chạm đích?"}
                </h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  {isEn
                    ? "Pick a preset or drag the sliders to preview your monthly contribution plan."
                    : "Chọn mẫu mục tiêu nhanh hoặc kéo thanh trượt để tính mức trích quỹ hàng tháng."}
                </p>
              </div>

              {/* Nút bấm chọn mẫu nhanh (bo góc kiểu nút MoMo) */}
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => {
                  const isMatch = target === p.amount && months === p.months;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setTarget(p.amount);
                        setMonths(p.months);
                        setSavedNow(Math.round(p.amount * 0.25));
                      }}
                      className={[
                        "cursor-pointer rounded-[10px] border px-3.5 py-1.5 text-xs font-semibold transition-all",
                        isMatch
                          ? "border-[#2FE3AC]/45 bg-brand-gradient text-white shadow-glow"
                          : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                      ].join(" ")}
                    >
                      {isEn ? p.en : p.vi}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4 border-t border-border-soft pt-4">
                <div>
                  <div className="mb-1.5 flex justify-between text-xs font-medium">
                    <span className="text-ink-secondary">
                      {isEn ? "Target amount" : "Số tiền mục tiêu"}
                    </span>
                    <span className="font-mono font-semibold text-ink-primary tabular-nums">
                      {formatMoney(target, "VND")}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5_000_000}
                    max={200_000_000}
                    step={5_000_000}
                    value={target}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setTarget(next);
                      if (savedNow > next) setSavedNow(next);
                    }}
                    className="w-full cursor-pointer accent-[#15C992]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex justify-between text-xs font-medium">
                    <span className="text-ink-secondary">
                      {isEn ? "Already saved" : "Số dư đã có sẵn"}
                    </span>
                    <span className="font-mono font-semibold text-income tabular-nums">
                      {formatMoney(savedNow, "VND")}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={target}
                    step={1_000_000}
                    value={savedNow}
                    onChange={(e) => setSavedNow(Number(e.target.value))}
                    className="w-full cursor-pointer accent-[#2BE3A8]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex justify-between text-xs font-medium">
                    <span className="text-ink-secondary">
                      {isEn ? "Timeframe" : "Thời gian hoàn thành"}
                    </span>
                    <span className="font-mono font-semibold text-ink-primary tabular-nums">
                      {months} {isEn ? "months" : "tháng"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={36}
                    step={1}
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full cursor-pointer accent-[#15C992]"
                  />
                </div>
              </div>
            </div>

            {/* Bên phải: Bảng kết quả trực quan vuông 0px */}
            <div className="flex flex-col items-center justify-between rounded-none border border-border bg-kpi-lavender p-6 text-center lg:col-span-5">
              <RadialGauge
                value={pct}
                label={isEn ? "saved" : "đã đạt"}
                status={pct >= 100 ? "income" : "brand"}
                size={144}
              />

              <div className="my-4 w-full border-y border-border-soft py-3">
                <p className="text-xs font-medium text-ink-secondary">
                  {isEn ? "Recommended monthly contribution" : "Mức cần trích quỹ mỗi tháng"}
                </p>
                <p className="mt-1 text-2xl font-bold text-ink-primary tabular-nums">
                  {formatMoney(monthly, "VND")}
                  <span className="text-xs font-medium text-ink-secondary">
                    /{isEn ? "mo" : "tháng"}
                  </span>
                </p>
              </div>

              <Link
                to="/register"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-[#2FE3AC]/45 bg-brand-gradient px-5 text-xs font-semibold text-white shadow-glow transition-opacity hover:bg-brand-gradient-hover sm:text-sm"
              >
                <span>
                  {isEn ? "Save this goal — Sign up" : "Lưu mục tiêu này — Đăng ký"}
                </span>
                <ArrowRight className="size-4" strokeWidth={2} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
