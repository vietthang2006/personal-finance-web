import { useState } from "react";
import { Building2, EyeOff, ShieldCheck } from "lucide-react";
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
      num: "01",
      stepLabel: isEn ? "Your Device" : "Trên máy bạn",
      title: `${bank.short} · ${bank.sampleFile}`,
      points: [
        isEn
          ? `Select Excel/CSV file exported from ${bank.name}.`
          : `Chọn tệp Excel/CSV tải về từ ngân hàng ${bank.name}.`,
        isEn
          ? `Contains sensitive header (${bank.rawAccount}).`
          : `File gốc còn chứa ${bank.rawAccount}.`,
      ],
      preview: (
        <div className="mt-3 space-y-1.5 rounded-[10px] border border-danger-border bg-danger-bg/70 p-2.5 text-[11px] text-danger">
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
      num: "02",
      stepLabel: isEn ? "Browser Filter" : "Lọc tại trình duyệt",
      title: isEn ? "Client-Side Sanitizer" : "Lọc sạch định danh tại chỗ",
      points: [
        isEn
          ? "Raw bank file is parsed in JavaScript inside your browser first."
          : "Tệp sao kê gốc được đọc & bóc tách ngay trên trình duyệt của bạn.",
        isEn
          ? "Strips Account No., CCCD/ID, cardholder name & bank metadata before staging."
          : "Loại bỏ Số TK, CCCD, họ tên chủ thẻ & tiêu đề sao kê trước khi tạo bản nháp.",
      ],
      preview: (
        <div className="mt-3 rounded-[10px] border border-brand-border bg-brand-soft px-3 py-2 text-center font-mono text-[11px] font-semibold text-brand-700">
          {isEn ? "CLEANED ROWS STAGED 24H" : "CHỈ LƯU NHÁP DÒNG SẠCH 24 GIỜ"}
        </div>
      ),
    },
    {
      num: "03",
      stepLabel: isEn ? "Smart Guard" : "Chống trùng & Duyệt",
      title: isEn ? "Deduplicate & Categorize" : "Rà soát & Gắn danh mục",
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
      num: "04",
      stepLabel: isEn ? "Clean Ledger" : "Sổ cái tinh gọn",
      title: isEn ? "Anonymized Cashflow" : "Đồng bộ Ví & Ngân sách",
      points: [
        isEn
          ? "Saves only clean Date, Amount & Note to your private ledger."
          : "Chỉ ghi nhận Ngày, Số tiền & Nội dung giao dịch tối giản.",
        isEn
          ? "Instantly updates Wallets, Monthly Cashflow & Budget gauges."
          : "Cập nhật tức thì số dư Ví, Biểu đồ dòng tiền & Hạn mức ngân sách.",
      ],
      preview: (
        <div className="mt-3 rounded-[10px] border border-income-border bg-income-bg/75 px-3 py-2 font-mono text-[11px] font-semibold text-income">
          {bank.cleanTx}
        </div>
      ),
    },
  ];

  return (
    <section
      id="bank-privacy"
      className="border-b border-border bg-surface-1 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-3.5 py-1 text-xs font-semibold text-brand-700">
            <ShieldCheck className="size-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn ? "PRIVACY & SECURITY" : "QUYỀN RIÊNG TƯ & BẢO MẬT"}
            </span>
          </div>

          <h2 className="font-editorial mt-4 text-3xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-4xl">
            {isEn
              ? "How FINP protects your bank statements"
              : "Cách FINP bảo vệ dữ liệu sao kê ngân hàng"}
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
            {isEn
              ? "Raw bank files stay on your device. Only sanitized transaction rows are staged for review."
              : "Tệp sao kê gốc luôn ở lại thiết bị của bạn. Chỉ các dòng giao dịch đã làm sạch mới được chuyển sang bước rà soát."}
          </p>
        </div>

        {/* Bank selector pills */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {BANKS.map((item) => {
            const active = item.id === selectedBankId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedBankId(item.id)}
                className={[
                  "inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2 text-xs font-semibold transition-colors duration-150",
                  active
                    ? "border-brand bg-brand text-[var(--color-brand-ink)]"
                    : "border-border bg-surface-2 text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                ].join(" ")}
              >
                <Building2 className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        {/* 4-step pipeline cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <article
              key={step.num}
              className="flex flex-col justify-between rounded-[16px] border border-border bg-surface-2/60 p-5 transition-colors hover:border-border-strong"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex size-7 items-center justify-center rounded-full bg-brand-soft font-mono text-xs font-bold text-brand-700">
                    {step.num}
                  </span>
                  <span className="text-[11px] font-medium text-ink-muted">
                    {step.stepLabel}
                  </span>
                </div>

                <h3 className="mt-3 truncate text-[15px] font-semibold text-ink-primary">
                  {step.title}
                </h3>

                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-secondary">
                  {step.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span aria-hidden="true" className="font-bold text-brand">
                        •
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {step.preview}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
