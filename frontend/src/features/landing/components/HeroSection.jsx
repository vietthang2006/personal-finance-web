import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

const PREVIEW_DATA = {
  VND: {
    symbol: "VND",
    netWorth: "148.500.000 ₫",
    income: "+32.000.000 ₫",
    expense: "−14.250.000 ₫",
    saved: "78%",
    bars: [42, 58, 48, 72, 65, 86, 78],
  },
  USD: {
    symbol: "USD",
    netWorth: "$5,892.85",
    income: "+$1,269.84",
    expense: "−$565.48",
    saved: "78%",
    bars: [42, 58, 48, 72, 65, 86, 78],
  },
  GBP: {
    symbol: "GBP",
    netWorth: "£4,640.62",
    income: "+£1,000.00",
    expense: "−£445.31",
    saved: "78%",
    bars: [42, 58, 48, 72, 65, 86, 78],
  },
};

export default function HeroSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [previewCurrency, setPreviewCurrency] = useState("VND");
  const active = PREVIEW_DATA[previewCurrency];

  return (
    <section
      id="top"
      className="relative overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pt-20"
    >
      {/* Hiệu ứng nền nhẹ */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-brand-500/12 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Cột trái: Thông điệp chính */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700">
            <Sparkles className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn
                ? "Privacy-First · Multi-Bank VN · Multi-Currency"
                : "Bảo mật tại trình duyệt · Đa ngân hàng VN · Đa tiền tệ"}
            </span>
          </div>

          <h1 className="text-3xl font-bold leading-[1.15] tracking-[-0.025em] text-ink-primary sm:text-5xl">
            {isEn ? (
              <>
                Master your{" "}
                <span className="bg-brand-gradient bg-clip-text text-transparent">
                  personal finances
                </span>{" "}
                with full privacy.
              </>
            ) : (
              <>
                Làm chủ{" "}
                <span className="bg-brand-gradient bg-clip-text text-transparent">
                  dòng tiền cá nhân
                </span>{" "}
                an toàn & rõ ràng mỗi ngày.
              </>
            )}
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-ink-secondary">
            {isEn
              ? "Track wallets, budgets, savings goals, and import statements from Vietcombank, MB Bank, Techcombank, BIDV, and VietinBank — parsed locally right in your browser so sensitive bank info never touches our server."
              : "Quản lý đa ví, ngân sách, mục tiêu tiết kiệm và nhập sao kê từ Vietcombank, MB Bank, Techcombank, BIDV, VietinBank — xử lý lọc trực tiếp ngay trên trình duyệt để dữ liệu nhạy cảm không bao giờ rời khỏi máy bạn."}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/register"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-brand-gradient px-6 text-sm font-semibold text-white shadow-glow transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-brand-gradient-hover"
            >
              <span>{isEn ? "Create free account" : "Tạo tài khoản miễn phí"}</span>
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>

            <Link
              to="/login"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-border-strong bg-shell px-6 text-sm font-semibold text-ink-primary transition-colors hover:bg-brand-50"
            >
              <span>{isEn ? "Sign in" : "Đăng nhập ngay"}</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-income" strokeWidth={2} aria-hidden="true" />
              {isEn ? "100% Free to start" : "Miễn phí sử dụng"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-brand-700" strokeWidth={2} aria-hidden="true" />
              {isEn ? "Client-side statement parsing" : "Lọc sao kê thủ công tại Frontend"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="size-4 text-transfer" strokeWidth={2} aria-hidden="true" />
              {isEn ? "2-way VCB FX rates" : "Tỷ giá VCB 2 chiều & chéo"}
            </span>
          </div>
        </div>

        {/* Cột phải: Bản xem trước Dashboard tương tác + thẻ nổi động */}
        <div className="relative lg:col-span-6">
          {/* Thẻ nổi góc trên phải */}
          <div className="animate-landing-float pointer-events-none absolute -right-2 -top-5 z-20 hidden rounded-2xl border border-income-border bg-shell px-3.5 py-2.5 shadow-card sm:flex sm:items-center sm:gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-income-bg text-income">
              <ShieldCheck className="size-4" strokeWidth={2} />
            </span>
            <div className="text-xs">
              <p className="font-semibold text-ink-primary">
                {isEn ? "Local Browser Filter" : "Lọc sạch tại trình duyệt"}
              </p>
              <p className="text-[11px] text-ink-muted">
                {isEn ? "Zero raw files sent to DB" : "Không gửi file gốc về BE/DB"}
              </p>
            </div>
          </div>

          {/* Khung Dashboard Preview */}
          <div className="relative rounded-[28px] border border-border-soft bg-shell p-5 shadow-shell sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border-soft pb-3.5">
              <div>
                <p className="text-xs font-medium text-ink-muted">
                  {isEn ? "Interactive Preview" : "Xem trước tương tác"}
                </p>
                <p className="text-sm font-semibold text-ink-primary">
                  {isEn ? "Monthly Financial Overview" : "Tổng quan tài chính tháng"}
                </p>
              </div>

              <div
                role="group"
                aria-label={isEn ? "Preview currency" : "Chọn tiền tệ xem trước"}
                className="inline-flex items-center rounded-full border border-border-soft bg-surface p-0.5"
              >
                {["VND", "USD", "GBP"].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setPreviewCurrency(code)}
                    className={[
                      "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                      previewCurrency === code
                        ? "bg-brand-gradient text-white shadow-2xs"
                        : "text-ink-muted hover:text-ink-primary",
                    ].join(" ")}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-kpi-lavender p-3.5">
                <p className="text-[11px] font-medium text-ink-secondary">
                  {isEn ? "Net Worth" : "Tài sản ròng"}
                </p>
                <p className="mt-1.5 text-base font-bold text-ink-primary tabular-nums">
                  {active.netWorth}
                </p>
              </div>
              <div className="rounded-2xl bg-kpi-mint p-3.5">
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
                  <ArrowDownLeft className="size-3 text-income" />
                  {isEn ? "Income" : "Thu nhập"}
                </p>
                <p className="mt-1.5 text-base font-bold text-income tabular-nums">
                  {active.income}
                </p>
              </div>
              <div className="rounded-2xl bg-kpi-peach p-3.5">
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
                  <ArrowUpRight className="size-3 text-expense" />
                  {isEn ? "Expense" : "Chi tiêu"}
                </p>
                <p className="mt-1.5 text-base font-bold text-expense tabular-nums">
                  {active.expense}
                </p>
              </div>
            </div>

            {/* Mini Animated Bar Chart */}
            <div className="mt-4 rounded-2xl bg-surface p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-ink-primary">
                  {isEn ? "7-Day Cashflow Pulse" : "Nhịp dòng tiền 7 ngày"}
                </span>
                <span className="rounded-full bg-income-bg px-2.5 py-0.5 text-[11px] font-semibold text-income">
                  {isEn ? `Goal ${active.saved}` : `Mục tiêu ${active.saved}`}
                </span>
              </div>
              <div className="flex h-28 items-end justify-between gap-2.5 pt-2">
                {active.bars.map((height, idx) => (
                  <div
                    key={idx}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  >
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className="w-full rounded-t-xl bg-brand-gradient transition-all duration-500"
                        style={{ height: `${height}%`, opacity: 0.65 + idx * 0.05 }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-ink-muted tabular-nums">
                      T{idx + 2}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Thẻ nổi góc dưới trái */}
          <div className="animate-landing-float-delayed pointer-events-none absolute -bottom-4 -left-2 z-20 hidden rounded-2xl border border-brand-border bg-shell px-3.5 py-2.5 shadow-card sm:flex sm:items-center sm:gap-2">
            <span className="relative flex size-2.5">
              <span className="animate-landing-pulse-ring absolute inline-flex h-full w-full rounded-full bg-income" />
              <span className="relative inline-flex size-2.5 rounded-full bg-income" />
            </span>
            <span className="text-xs font-semibold text-ink-primary">
              VCB · MB · TCB · BIDV · VietinBank
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
