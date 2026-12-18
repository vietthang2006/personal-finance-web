import { useState } from "react";
import {
  Building2,
  EyeOff,
  ShieldCheck,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

const BANKS = [
  {
    id: "vcb",
    name: "Vietcombank",
    short: "VCB",
    sampleFile: "VCB_SaoKe_Thang11.xlsx",
    rawAccount: "STK: 1029384756 · NGUYEN VAN A",
    rawId: "CIF/CCCD: 001204008912",
    cleanTx: "29/11/2026 · −125.000\u00A0₫ · Highlands Coffee",
  },
  {
    id: "tcb",
    name: "Techcombank",
    short: "TCB",
    sampleFile: "TCB_Statement_Nov2026.xlsx",
    rawAccount: "STK: 190366778899 · LE VAN C",
    rawId: "Branch: Hà Nội · ID: 079201***",
    cleanTx: "27/11/2026 · −480.000\u00A0₫ · WinMart Siêu thị",
  },
  {
    id: "bidv",
    name: "BIDV",
    short: "BIDV",
    sampleFile: "BIDV_SmartBanking_112026.xlsx",
    rawAccount: "STK: 21510002345678 · PHAM VAN D",
    rawId: "Số thẻ: 9704 18** **** 4321",
    cleanTx: "26/11/2026 · −65.000\u00A0₫ · GrabBike",
  },
  {
    id: "vtb",
    name: "VietinBank",
    short: "VTB",
    sampleFile: "VietinBank_iPay_SaoKe.xlsx",
    rawAccount: "STK: 108870123456 · HOANG THI E",
    rawId: "Địa chỉ: Q. Cầu Giấy, Hà Nội",
    cleanTx: "25/11/2026 · −1.200.000\u00A0₫ · Tiền điện EVN",
  },
];

export default function BankPrivacySection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [selectedBankId, setSelectedBankId] = useState("vcb");
  const bank = BANKS.find((b) => b.id === selectedBankId) ?? BANKS[0];

  const steps = [
    {
      stepLabel: isEn ? "Stage 01 · Your Device" : "Giai đoạn 01 · Trên máy bạn",
      title: `${bank.short} · ${bank.sampleFile}`,
      offsetClass: "lg:mt-0",
      points: [
        isEn
          ? `Select Excel/CSV file exported from ${bank.name}.`
          : `Chọn tệp Excel/CSV tải về từ ngân hàng ${bank.name}.`,
        isEn
          ? `Contains sensitive header (${bank.rawAccount}).`
          : `File gốc còn chứa ${bank.rawAccount}.`,
      ],
      preview: (
        <div className="mt-3 space-y-1.5 border border-danger-border bg-danger-bg/60 p-2.5 text-[11px] text-danger">
          <div className="flex items-center justify-between gap-2 font-mono">
            <span className="truncate">{bank.rawAccount}</span>
            <EyeOff className="size-3.5 shrink-0" />
          </div>
          <div className="flex items-center justify-between gap-2 font-mono">
            <span className="truncate">{bank.rawId}</span>
            <EyeOff className="size-3.5 shrink-0" />
          </div>
        </div>
      ),
    },
    {
      stepLabel: isEn ? "Stage 02 · Browser Filter" : "Giai đoạn 02 · Lọc tại trình duyệt",
      title: isEn ? "Client-Side Sanitizer" : "Lọc sạch định danh tại chỗ",
      offsetClass: "lg:mt-14",
      scanning: true,
      points: [
        isEn
          ? "Raw bank file is parsed in JavaScript inside your browser first."
          : "Tệp sao kê gốc được đọc & bóc tách ngay trên trình duyệt của bạn.",
        isEn
          ? "Strips Account No., CCCD/ID, cardholder name & bank metadata before staging."
          : "Loại bỏ Số TK, CCCD, họ tên chủ thẻ & tiêu đề sao kê trước khi tạo bản nháp.",
      ],
      preview: (
        <div className="mt-3 border border-brand-border bg-brand-50 px-3 py-2 text-center font-mono text-[11px] font-semibold text-brand-700">
          {isEn ? "CLEANED ROWS STAGED 24H FOR REVIEW" : "CHỈ LƯU NHÁP DÒNG SẠCH TRONG 24 GIỜ"}
        </div>
      ),
    },
    {
      stepLabel: isEn ? "Stage 03 · Smart Guard" : "Giai đoạn 03 · Chống trùng & Kiểm duyệt",
      title: isEn ? "Deduplicate & Categorize" : "Rà soát & Gắn danh mục",
      offsetClass: "lg:mt-6",
      points: [
        isEn
          ? "Detects duplicate rows & neutralizes Excel Formula Injection."
          : "Tự phát hiện giao dịch trùng & khóa mã độc Formula Injection.",
        isEn
          ? "Assign income/expense categories row-by-row before confirming."
          : "Bạn trực tiếp kiểm tra, chỉnh danh mục từng dòng trước khi lưu.",
      ],
      preview: null,
    },
    {
      stepLabel: isEn ? "Stage 04 · Clean Ledger" : "Giai đoạn 04 · Sổ cái tinh gọn",
      title: isEn ? "Anonymized Cashflow" : "Đồng bộ Ví & Ngân sách",
      offsetClass: "lg:mt-16",
      points: [
        isEn
          ? "Saves only clean Date, Amount & Note to your private ledger."
          : "Chỉ ghi nhận Ngày, Số tiền & Nội dung giao dịch tối giản.",
        isEn
          ? "Instantly updates Wallets, Monthly Cashflow & Budget gauges."
          : "Cập nhật tức thì số dư Ví, Biểu đồ dòng tiền & Hạn mức ngân sách.",
      ],
      preview: (
        <div className="mt-3 border border-income-border bg-income-bg/65 px-3 py-2 font-mono text-[11px] font-semibold text-income">
          {bank.cleanTx}
        </div>
      ),
    },
  ];

  return (
    <section
      id="bank-privacy"
      className="relative overflow-hidden border-b border-border-soft bg-surface/65 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Cụm Tiêu đề & Con số Bảo chứng kiểu "HÀNH TRÌNH SIÊU ỨNG DỤNG MOMO" (Ảnh 4) */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="momo-neon-badge inline-flex items-center gap-2 px-4 py-1.5 text-xs font-bold tracking-[0.14em] uppercase">
            <ShieldCheck className="size-3.5 text-[#4FF2BF]" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn ? "PRIVACY ARCHITECTURE JOURNEY" : "HÀNH TRÌNH BẢO VỆ SAO KÊ"}
            </span>
          </div>

          <h2 className="font-display mt-4 text-3xl font-bold tracking-[-0.01em] text-ink-primary sm:text-5xl">
            {isEn
              ? "Multi-Bank Statement Pipeline"
              : "Luồng Lọc Sao Kê Đa Ngân Hàng"}
          </h2>

          {/* 3 Con số Bảo chứng chính xác theo hành vi thực tế */}
          <div className="mt-8 grid grid-cols-1 gap-6 border-y border-border-soft py-6 sm:grid-cols-3">
            <div>
              <p className="text-3xl font-extrabold tracking-tight text-brand-700 tabular-nums sm:text-4xl">
                4 {isEn ? "Banks + CSV" : "Ngân hàng + CSV"}
              </p>
              <p className="mt-1 text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                {isEn ? "VCB · TCB · BIDV · VIETINBANK" : "VCB · TCB · BIDV · VIETINBANK"}
              </p>
            </div>
            <div>
              <p className="text-3xl font-extrabold tracking-tight text-income tabular-nums sm:text-4xl">
                {isEn ? "Browser Parse" : "Lọc tại chỗ"}
              </p>
              <p className="mt-1 text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                {isEn ? "RAW FILE STRIPPED LOCALLY" : "TÁCH BỎ ĐỊNH DANH TẠI TRÌNH DUYỆT"}
              </p>
            </div>
            <div>
              <p className="text-3xl font-extrabold tracking-tight text-brand-700 tabular-nums sm:text-4xl">
                24h {isEn ? "Drafts" : "Lưu nháp"}
              </p>
              <p className="mt-1 text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                {isEn ? "CLEANED ROWS EXPIRE AUTOMATICALLY" : "DÒNG SẠCH TỰ HỦY NẾU CHƯA XÁC NHẬN"}
              </p>
            </div>
          </div>
        </div>

        {/* Các nút bấm tương tác chọn Ngân hàng (bo góc kiểu nút MoMo) */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          {BANKS.map((item) => {
            const active = item.id === selectedBankId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedBankId(item.id)}
                className={[
                  "inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2 text-xs font-semibold transition-all duration-200",
                  active
                    ? "border-[#2FE3AC]/50 bg-brand-gradient text-white shadow-glow"
                    : "border-border bg-shell text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                ].join(" ")}
              >
                <Building2 className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        {/* Sơ đồ Thẻ 2 Tầng Vuông 0px xếp Zig-Zag nối dây đứt nét động (theo đúng Ảnh 4 MoMo) */}
        <div className="relative mt-12">
          {/* Đường nối đứt nét SVG chạy động phía sau các thẻ trên Desktop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 260"
            fill="none"
            className="pointer-events-none absolute inset-x-0 top-12 hidden h-64 w-full lg:block"
          >
            <path
              d="M 140 65 C 260 65, 310 155, 445 155 C 580 155, 630 95, 755 95 C 880 95, 935 170, 1060 170"
              stroke="var(--color-brand-500)"
              strokeOpacity="0.55"
              strokeWidth="2.5"
              className="animate-dash-flow"
            />
          </svg>

          <div className="relative z-10 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <article
                key={step.stepLabel}
                className={[
                  "relative flex flex-col overflow-hidden rounded-none border border-border bg-shell shadow-card transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-border-strong hover:shadow-card-hover",
                  step.offsetClass,
                ].join(" ")}
              >
                {step.scanning && (
                  <div
                    aria-hidden="true"
                    className="animate-landing-scan pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-transparent via-brand-500/20 to-transparent"
                  />
                )}

                {/* Tầng 1: Dải Header đậm màu Brunswick Green (#0C4137) giống thẻ Hành trình MoMo */}
                <div className="card-tier-header px-4 py-3.5">
                  <p className="text-[11px] font-medium text-[#9ED3BF]">
                    {step.stepLabel}
                  </p>
                  <h3 className="mt-0.5 truncate text-base font-bold text-white">
                    {step.title}
                  </h3>
                </div>

                {/* Tầng 2: Thân thẻ vuông sắc nét với gạch đầu dòng mũi tên → */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <ul className="space-y-2.5 text-xs leading-relaxed text-ink-secondary">
                    {step.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="font-mono font-bold text-brand-700"
                        >
                          →
                        </span>
                        <span className="text-ink-primary">{pt}</span>
                      </li>
                    ))}
                  </ul>

                  {step.preview}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
