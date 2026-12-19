import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  FileSpreadsheet,
  PieChart,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

const PREVIEW_DATA = {
  VND: {
    symbol: "VND",
    netWorth: "148.500.000 ₫",
    income: "+32.000.000 ₫",
    expense: "−14.250.000 ₫",
    safeDaily: "591.000 ₫",
    saved: "78%",
    bars: [42, 58, 48, 72, 65, 86, 78],
    wallets: [
      { name: "Vietcombank Lương", type: "BANK", bal: "84.200.000\u00A0₫" },
      { name: "Ví điện tử & Chi tiêu", type: "E-WALLET", bal: "12.800.000\u00A0₫" },
      { name: "Tiết kiệm Kỳ hạn", type: "SAVINGS", bal: "51.500.000\u00A0₫" },
    ],
  },
  USD: {
    symbol: "USD",
    netWorth: "$5,892.85",
    income: "+$1,269.84",
    expense: "−$565.48",
    safeDaily: "$23.45",
    saved: "78%",
    bars: [42, 58, 48, 72, 65, 86, 78],
    wallets: [
      { name: "Vietcombank Payroll", type: "BANK", bal: "$3,341.27" },
      { name: "Daily E-Wallet", type: "E-WALLET", bal: "$507.93" },
      { name: "Term Deposit", type: "SAVINGS", bal: "$2,043.65" },
    ],
  },
  GBP: {
    symbol: "GBP",
    netWorth: "£4,640.62",
    income: "+£1,000.00",
    expense: "−£445.31",
    safeDaily: "£18.46",
    saved: "78%",
    bars: [42, 58, 48, 72, 65, 86, 78],
    wallets: [
      { name: "Vietcombank Payroll", type: "BANK", bal: "£2,631.25" },
      { name: "Daily E-Wallet", type: "E-WALLET", bal: "£400.00" },
      { name: "Term Deposit", type: "SAVINGS", bal: "£1,609.37" },
    ],
  },
};

export default function HeroSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [previewCurrency, setPreviewCurrency] = useState("VND");
  const [activeStageTab, setActiveStageTab] = useState("overview");
  const active = PREVIEW_DATA[previewCurrency];

  const stageTabs = [
    {
      id: "overview",
      icon: PieChart,
      label: isEn ? "Finance Hub" : "Trung tâm TC",
    },
    {
      id: "wallets",
      icon: Wallet,
      label: isEn ? "Wallets & FX" : "Đa Ví & Tỷ giá",
    },
    {
      id: "statement",
      icon: FileSpreadsheet,
      label: isEn ? "Local Parser" : "Lọc Sao kê",
    },
    {
      id: "goals",
      icon: Target,
      label: isEn ? "Goals" : "Tích lũy",
    },
  ];

  return (
    <section
      id="top"
      className="bg-aurora-hero bg-noise-subtle relative overflow-hidden border-b border-border pb-16 pt-12 text-[#EAF0F6] sm:pb-24 sm:pt-16 lg:pt-20"
    >
      {/* Subtle Aurora bottom hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#2EE6A6]/40 to-transparent"
      />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Cột trái (5/12): Thông điệp kiểu Siêu ứng dụng MoMo × Phong cách chữ Monestra */}
        <div className="space-y-6 lg:col-span-5">
          <div className="momo-neon-badge inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold tracking-wide">
            <Sparkles className="size-3.5 text-[#4FF2BF]" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn
                ? "PRIVACY-FIRST · PERSONAL FINANCE HUB"
                : "TRỢ THỦ TÀI CHÍNH CÁ NHÂN · BẢO MẬT TẠI CHỖ"}
            </span>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-bold tracking-[0.16em] text-[#5BF4C6] uppercase sm:text-base">
              {isEn ? "TRACK EVERY ₫ WITH CLARITY" : "CẦN RÕ DÒNG TIỀN MỖI NGÀY?"}
            </p>
            <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-[-0.01em] text-white sm:text-6xl">
              {isEn ? "Master Cashflow in One Touch." : "Chạm FINP, Rõ Ngay Tức Thì."}
            </h1>
          </div>

          <p className="text-sm leading-relaxed text-[#D4EAE2] sm:text-[15px]">
            {isEn ? (
              <>
                All your daily financial workflows unified in one high-precision hub:{" "}
                <strong className="font-semibold text-white">
                  Multi-Account Ledger, 2-Way VCB FX Conversion, Client-Side Statement Sanitizer, Smart Budget Alerts, and Atomic Savings Goals.
                </strong>
              </>
            ) : (
              <>
                Thực hiện trọn vẹn mọi nhu cầu quản lý tài chính cá nhân trên một trung tâm duy nhất:{" "}
                <strong className="font-semibold text-white">
                  Quản lý đa tài khoản, Quy đổi tỷ giá VCB 2 chiều, Lọc sao kê tại trình duyệt, Cảnh báo ngân sách 80% và Tích lũy mục tiêu.
                </strong>
              </>
            )}
          </p>

          <p className="text-[13px] leading-relaxed text-[#BBD8CE]">
            {isEn
              ? "Raw bank files are parsed locally in your browser — only cleaned transaction rows are staged for 24h review before saving."
              : "File sao kê gốc được xử lý ngay trên trình duyệt — chỉ các dòng giao dịch đã làm sạch mới được lưu nháp tạm 24 giờ để bạn đối soát."}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/register"
              className="inline-flex h-12 items-center gap-2 rounded-[10px] border border-[#52F6C3]/55 bg-brand-gradient px-6 text-sm font-semibold text-white shadow-glow transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-brand-gradient-hover"
            >
              <span>{isEn ? "Create free account" : "Mở Trung tâm miễn phí"}</span>
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>

            <Link
              to="/login"
              className="inline-flex h-12 items-center gap-2 rounded-[10px] border border-[#2FE3AC]/35 bg-[#061A15]/80 px-6 text-sm font-semibold text-[#E8FBF4] backdrop-blur-xs transition-colors hover:border-[#52F6C3] hover:bg-[#0C4137]/75"
            >
              <span>{isEn ? "Sign in" : "Đăng nhập ngay"}</span>
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-[#2FE3AC]/25 pt-4 text-xs">
            <div>
              <p className="font-mono text-base font-bold text-[#5BF4C6] tabular-nums">4 BANKS</p>
              <p className="text-[13px] text-[#C5E0D6]">VCB · TCB · BIDV · VTB</p>
            </div>
            <div className="border-l border-[#2FE3AC]/25 pl-3">
              <p className="font-mono text-base font-bold text-[#5BF4C6] tabular-nums">24H STAGE</p>
              <p className="text-[13px] text-[#C5E0D6]">
                {isEn ? "Local filter, 24h draft" : "Lọc tại chỗ, nháp 24h"}
              </p>
            </div>
            <div className="border-l border-[#2FE3AC]/25 pl-3">
              <p className="font-mono text-base font-bold text-[#5BF4C6] tabular-nums">2-WAY FX</p>
              <p className="text-[13px] text-[#C5E0D6]">
                {isEn ? "Live VCB cross-rate" : "Tỷ giá chéo VCB"}
              </p>
            </div>
          </div>
        </div>

        {/* Cột phải (7/12): Sân khấu Tương tác Viền Phát Sáng (MoMo Showcase Stage × Khung Vuông 0px) */}
        <div className="relative lg:col-span-7">
          {/* Khung sân khấu chữ nhật sắc cạnh 0px có viền rim-light Ngọc lục bảo */}
          <div className="relative rounded-none border border-[#3CEBB5]/50 bg-[#051411]/92 p-4 shadow-[0_0_48px_-12px_rgba(21,201,146,0.42)] backdrop-blur-md sm:p-6">
            {/* Thanh điều khiển đỉnh sân khấu: Chọn phân hệ tương tác + Chọn tiền tệ */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#2FE3AC]/20 pb-4">
              {/* Các nút chuyển phân hệ kiểu thẻ nổi trên màn hình MoMo */}
              <div
                role="tablist"
                aria-label={isEn ? "Interactive feature preview" : "Xem trước tính năng tương tác"}
                className="flex flex-wrap items-center gap-1.5"
              >
                {stageTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isSelected = activeStageTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveStageTab(tab.id)}
                      className={[
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-all duration-200",
                        isSelected
                          ? "border-[#52F6C3]/60 bg-brand-gradient text-white shadow-glow"
                          : "border-[#2FE3AC]/20 bg-[#09211C] text-[#A4C6BB] hover:border-[#2FE3AC]/45 hover:text-white",
                      ].join(" ")}
                    >
                      <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Bộ chọn tiền tệ trực tiếp */}
              <div
                role="group"
                aria-label={isEn ? "Preview currency" : "Chọn tiền tệ xem trước"}
                className="inline-flex items-center rounded-none border border-[#2FE3AC]/25 bg-[#081C18] p-0.5"
              >
                {["VND", "USD", "GBP"].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setPreviewCurrency(code)}
                    className={[
                      "cursor-pointer rounded-[6px] px-2.5 py-1 text-[11px] font-bold transition-colors",
                      previewCurrency === code
                        ? "bg-[#15C992] text-[#041510]"
                        : "text-[#8FB3A7] hover:text-white",
                    ].join(" ")}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {/* Màn hình nội dung động theo Tab được chọn */}
            {activeStageTab === "overview" && (
              <div key="overview" className="animate-slab-in space-y-4">
                {/* 3 ô sổ cái KPI vuông 0px */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-none border border-[#2FE3AC]/25 border-t-2 border-t-[#2FE3AC] bg-[#0A241E] p-3.5">
                    <p className="text-[11px] font-medium text-[#9EC0B5]">
                      {isEn ? "Net Worth" : "Tổng tài sản ròng"}
                    </p>
                    <p className="mt-1.5 text-base font-bold text-white tabular-nums">
                      {active.netWorth}
                    </p>
                  </div>
                  <div className="rounded-none border border-[#2BE3A8]/25 border-t-2 border-t-[#2BE3A8] bg-[#092920] p-3.5">
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9EC0B5]">
                      <ArrowDownLeft className="size-3 text-[#2BE3A8]" />
                      {isEn ? "Monthly Income" : "Thu nhập tháng"}
                    </p>
                    <p className="mt-1.5 text-base font-bold text-[#2BE3A8] tabular-nums">
                      {active.income}
                    </p>
                  </div>
                  <div className="rounded-none border border-[#F59E0B]/30 border-t-2 border-t-[#F59E0B] bg-[#1E1910] p-3.5">
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D6C4A8]">
                      <ArrowUpRight className="size-3 text-[#F59E0B]" />
                      {isEn ? "Monthly Expense" : "Chi tiêu tháng"}
                    </p>
                    <p className="mt-1.5 text-base font-bold text-[#FBBF24] tabular-nums">
                      {active.expense}
                    </p>
                  </div>
                </div>

                {/* Dải phím tắt nhanh kiểu Ví MoMo ngay trong màn xem trước */}
                <div className="grid grid-cols-4 gap-2 border border-[#2FE3AC]/18 bg-[#081D18] p-2.5 text-center text-[11px]">
                  {[
                    { icon: ArrowLeftRight, label: isEn ? "Record Tx" : "Ghi Thu/Chi" },
                    { icon: Wallet, label: isEn ? "Transfer" : "Chuyển ví" },
                    { icon: FileSpreadsheet, label: isEn ? "Import CSV" : "Nhập sao kê" },
                    { icon: Target, label: isEn ? "Save Goal" : "Góp quỹ" },
                  ].map((act) => {
                    const ActIcon = act.icon;
                    return (
                      <Link
                        key={act.label}
                        to="/register"
                        className="group flex flex-col items-center gap-1.5 py-1 text-[#B7D6CC] transition-colors hover:text-[#4FF2BF]"
                      >
                        <span className="flex size-8 items-center justify-center rounded-[9px] border border-[#2FE3AC]/30 bg-[#0C4137] text-[#4FF2BF] transition-transform group-hover:-translate-y-0.5">
                          <ActIcon className="size-4" strokeWidth={1.85} />
                        </span>
                        <span className="font-medium">{act.label}</span>
                      </Link>
                    );
                  })}
                </div>

                {/* Biểu đồ cột sắc cạnh 0px */}
                <div className="rounded-none border border-[#2FE3AC]/18 bg-[#081B17] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">
                      {isEn ? "7-Day Cashflow Rhythm" : "Nhịp dòng tiền 7 ngày gần nhất"}
                    </span>
                    <span className="rounded-none border border-[#2BE3A8]/35 bg-[#0C4137] px-2.5 py-0.5 text-[11px] font-semibold text-[#4FF2BF] tabular-nums">
                      {isEn
                        ? `Safe/day: ${active.safeDaily}`
                        : `An toàn/ngày: ${active.safeDaily}`}
                    </span>
                  </div>
                  <div className="flex h-24 items-end justify-between gap-2.5 pt-1">
                    {active.bars.map((height, idx) => {
                      const dayLabels = isEn
                        ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                        : ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
                      return (
                        <div
                          key={dayLabels[idx]}
                          className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                        >
                          <div className="flex w-full flex-1 items-end bg-[#0C2B24]/60">
                            <div
                              className="w-full rounded-none border-t border-[#70FFD2] bg-gradient-to-t from-[#0C4137] to-[#17D49B] transition-all duration-500"
                              style={{ height: `${height}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] font-medium text-[#B8D7CD] tabular-nums">
                            {dayLabels[idx]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeStageTab === "wallets" && (
              <div key="wallets" className="animate-slab-in space-y-3">
                <div className="flex items-center justify-between border-b border-[#2FE3AC]/15 pb-2 text-xs text-[#9EC0B5]">
                  <span>
                    {isEn
                      ? "Unified Multi-Wallet Balance (VCB FX Synced)"
                      : "Tổng hợp số dư đa ví (Đồng bộ tỷ giá VCB 2 chiều)"}
                  </span>
                  <span className="font-mono font-bold text-[#4FF2BF]">{active.netWorth}</span>
                </div>
                {active.wallets.map((w) => (
                  <div
                    key={w.name}
                    className="flex items-center justify-between rounded-none border border-[#2FE3AC]/22 border-l-[3px] border-l-[#15C992] bg-[#09221C] px-4 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{w.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#7FA699]">{w.type}</p>
                    </div>
                    <p className="font-mono text-sm font-bold text-[#4FF2BF] tabular-nums">
                      {w.bal}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeStageTab === "statement" && (
              <div key="statement" className="animate-slab-in relative overflow-hidden rounded-none border border-[#2FE3AC]/30 bg-[#081F1A] p-4">
                <div
                  aria-hidden="true"
                  className="animate-landing-scan pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-[#2FE3AC]/22 to-transparent"
                />
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#5BF4C6]">
                    VCB_SaoKe_Thang12.xlsx
                  </span>
                  <span className="rounded-none border border-[#2BE3A8]/40 bg-[#0C4137] px-2 py-0.5 text-[10px] font-bold text-white">
                    {isEn ? "LOCAL PARSE · 24H STAGE" : "LỌC TẠI TRÌNH DUYỆT · NHÁP 24H"}
                  </span>
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between border border-red-400/30 bg-red-950/40 px-3 py-2 font-mono text-red-300 line-through">
                    <span>STK: 0981234567 · CCCD: 03409900****</span>
                    <span className="no-underline font-sans text-[11px] font-semibold text-[#4FF2BF]">
                      {isEn ? "Stripped" : "Đã xóa"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border border-[#2FE3AC]/30 bg-[#0C332B] px-3 py-2 text-white">
                    <span>16/12/2026 · Highlands Coffee</span>
                    <span className="font-mono font-semibold text-[#FBBF24]">−125.000 ₫</span>
                  </div>
                  <div className="flex items-center justify-between border border-[#2FE3AC]/30 bg-[#0C332B] px-3 py-2 text-white">
                    <span>15/12/2026 · Lương & Thưởng tháng 12</span>
                    <span className="font-mono font-semibold text-[#2BE3A8]">+32.000.000 ₫</span>
                  </div>
                </div>
              </div>
            )}

            {activeStageTab === "goals" && (
              <div key="goals" className="animate-slab-in space-y-3">
                {[
                  {
                    title: isEn ? "6-Month Emergency Reserve" : "Quỹ dự phòng khẩn cấp 6 tháng",
                    pct: 78,
                    sub: isEn ? "On track · Atomic wallet transfer" : "Đúng tiến độ · Trích quỹ nguyên tử từ ví",
                  },
                  {
                    title: isEn ? "MacBook Pro Workstation" : "Nâng cấp MacBook làm việc",
                    pct: 92,
                    sub: isEn ? "Almost achieved · 1 month left" : "Sắp hoàn thành · Còn 1 kỳ trích quỹ",
                  },
                ].map((g) => (
                  <div
                    key={g.title}
                    className="rounded-none border border-[#2FE3AC]/22 bg-[#09221C] p-4"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span>{g.title}</span>
                      <span className="font-mono text-[#4FF2BF]">{g.pct}%</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full bg-[#051411]">
                      <div
                        className="h-full bg-gradient-to-r from-[#0E8A63] to-[#3CEBB5] transition-all duration-500"
                        style={{ width: `${g.pct}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[#92B6AA]">{g.sub}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Thanh trạng thái đáy sân khấu */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#2FE3AC]/20 pt-3 text-xs text-[#C2DED4]">
              <span className="inline-flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="animate-landing-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#2BE3A8]" />
                  <span className="relative inline-flex size-2 rounded-full bg-[#2BE3A8]" />
                </span>
                <span>
                  {isEn
                    ? "Raw files parsed locally · cleaned drafts expire after 24h"
                    : "File gốc lọc trên trình duyệt · bản nháp sạch tự hủy sau 24 giờ"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#5BF4C6]">
                <ShieldCheck className="size-3.5" strokeWidth={2} />
                <span>{isEn ? "Local Sanitizer" : "Lọc tại chỗ"}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
