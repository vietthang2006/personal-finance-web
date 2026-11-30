import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  EyeOff,
  FileSpreadsheet,
  Laptop,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

const BANKS = [
  {
    id: "vcb",
    name: "Vietcombank",
    short: "VCB",
    accent: "bg-income-bg text-income border-income-border",
    sampleFile: "VCB_SaoKe_Thang11.xlsx",
    rawAccount: "STK: 1029384756 · NGUYEN VAN A",
    rawId: "CIF/CCCD: 001204008912",
    cleanTx: "29/11/2026 · −125.000 ₫ · Highlands Coffee",
  },
  {
    id: "mb",
    name: "MB Bank",
    short: "MB",
    accent: "bg-brand-50 text-brand-700 border-brand-border",
    sampleFile: "MBBank_LichSuGD_112026.xlsx",
    rawAccount: "STK: 0981234567 · TRAN THI B",
    rawId: "CCCD: 034099004512",
    cleanTx: "28/11/2026 · +18.500.000 ₫ · Lương tháng 11",
  },
  {
    id: "tcb",
    name: "Techcombank",
    short: "TCB",
    accent: "bg-danger-bg text-danger border-danger-border",
    sampleFile: "TCB_Statement_Nov2026.csv",
    rawAccount: "STK: 190366778899 · LE VAN C",
    rawId: "Branch: Hà Nội · ID: 079201***",
    cleanTx: "27/11/2026 · −480.000 ₫ · WinMart Siêu thị",
  },
  {
    id: "bidv",
    name: "BIDV",
    short: "BIDV",
    accent: "bg-transfer-bg text-transfer border-transfer-border",
    sampleFile: "BIDV_SmartBanking_112026.xlsx",
    rawAccount: "STK: 21510002345678 · PHAM VAN D",
    rawId: "Số thẻ: 9704 18** **** 4321",
    cleanTx: "26/11/2026 · −65.000 ₫ · GrabBike",
  },
  {
    id: "vtb",
    name: "VietinBank",
    short: "VTB",
    accent: "bg-warning-bg text-warning border-warning-border",
    sampleFile: "VietinBank_iPay_SaoKe.xlsx",
    rawAccount: "STK: 108870123456 · HOANG THI E",
    rawId: "Địa chỉ: Q. Cầu Giấy, Hà Nội",
    cleanTx: "25/11/2026 · −1.200.000 ₫ · Tiền điện EVN",
  },
];

export default function BankPrivacySection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [selectedBankId, setSelectedBankId] = useState("mb");
  const bank = BANKS.find((b) => b.id === selectedBankId) ?? BANKS[0];

  return (
    <section
      id="bank-privacy"
      className="border-y border-border-soft bg-surface/70 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-income-border bg-income-bg px-3.5 py-1.5 text-xs font-semibold text-income">
            <ShieldCheck className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>
              {isEn
                ? "100% Client-Side Statement Processing"
                : "Xử lý sao kê 100% trực tiếp tại Frontend"}
            </span>
          </div>

          <h2 className="mt-4 text-2xl font-bold tracking-[-0.02em] text-ink-primary sm:text-4xl">
            {isEn
              ? "Import statements from major Vietnamese banks — zero sensitive data sent to server"
              : "Nhập sao kê nhiều ngân hàng — Dữ liệu nhạy cảm không bao giờ rời khỏi máy bạn"}
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
            {isEn
              ? "Upload CSV or Excel (.xlsx) statements from Vietcombank, MB Bank, Techcombank, BIDV, or VietinBank. Our browser-side parser strips account numbers, personal IDs, and bank headers locally on your device before you review and confirm clean transactions."
              : "Hỗ trợ tải tệp sao kê CSV / Excel (.xlsx) từ Vietcombank, MB Bank, Techcombank, BIDV, VietinBank. Toàn bộ bước đọc file và lọc bỏ thông tin cá nhân (Số tài khoản, CCCD, họ tên chủ thẻ, tiêu đề ngân hàng) được thực hiện thủ công ngay tại trình duyệt — tuyệt đối không đưa file gốc hay dữ liệu nhạy cảm về Backend và DB."}
          </p>
        </div>

        {/* Thanh chọn ngân hàng tương tác */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          {BANKS.map((item) => {
            const active = item.id === selectedBankId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedBankId(item.id)}
                className={[
                  "inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-200",
                  active
                    ? "border-brand-600 bg-brand-gradient text-white shadow-glow"
                    : "border-border-soft bg-shell text-ink-secondary hover:border-brand-200 hover:text-ink-primary",
                ].join(" ")}
              >
                <Building2 className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        {/* Sơ đồ luồng xử lý động 3 bước */}
        <div className="mt-10 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-11">
          {/* Bước 1: File gốc trên máy người dùng */}
          <div className="flex flex-col justify-between rounded-[24px] border border-border-soft bg-shell p-5 shadow-card lg:col-span-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
                  <FileSpreadsheet className="size-3.5 text-brand-700" />
                  {isEn ? "Step 1 · Your Device" : "Bước 1 · Trên máy bạn"}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${bank.accent}`}
                >
                  {bank.short}
                </span>
              </div>

              <h3 className="mt-3 text-base font-semibold text-ink-primary">
                {isEn ? "Raw Bank Statement" : "File sao kê ngân hàng gốc"}
              </h3>
              <p className="mt-1 font-mono text-xs text-ink-muted">
                {bank.sampleFile}
              </p>

              <div className="mt-4 space-y-2 rounded-2xl bg-surface p-3 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-danger-bg/70 px-2.5 py-1.5 text-danger">
                  <span className="truncate font-mono text-[11px]">{bank.rawAccount}</span>
                  <EyeOff className="size-3.5 shrink-0" />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-danger-bg/70 px-2.5 py-1.5 text-danger">
                  <span className="truncate font-mono text-[11px]">{bank.rawId}</span>
                  <EyeOff className="size-3.5 shrink-0" />
                </div>
                <div className="rounded-xl bg-shell px-2.5 py-1.5 text-[11px] text-ink-primary">
                  {bank.cleanTx}
                </div>
              </div>
            </div>

            <p className="mt-4 text-[11px] text-ink-muted">
              {isEn
                ? "Contains private account & identity headers."
                : "Chứa số tài khoản, CCCD và thông tin chủ thẻ."}
            </p>
          </div>

          {/* Mũi tên dòng chảy động 1 */}
          <div
            aria-hidden="true"
            className="hidden items-center justify-center lg:col-span-1 lg:flex"
          >
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-brand-100">
              <div className="animate-landing-flow h-full w-1/2 rounded-full bg-brand-gradient" />
            </div>
          </div>

          {/* Bước 2: Trình duyệt lọc tại chỗ (Hiệu ứng quét động) */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-[24px] border-2 border-brand-500/60 bg-shell p-5 shadow-glow lg:col-span-3">
            {/* Tia quét động */}
            <div
              aria-hidden="true"
              className="animate-landing-scan pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-brand-500/18 to-transparent"
            />

            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                  <Laptop className="size-3.5" />
                  {isEn ? "Step 2 · Browser Only" : "Bước 2 · Xử lý tại Frontend"}
                </span>
                <Lock className="size-4 text-brand-700" aria-hidden="true" />
              </div>

              <h3 className="mt-3 text-base font-semibold text-ink-primary">
                {isEn ? "Local Privacy Sanitizer" : "Lọc & Ẩn thông tin tại chỗ"}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                {isEn
                  ? "Parsed 100% in JavaScript inside your browser memory:"
                  : "Đọc file & chuẩn hóa ngay trong bộ nhớ trình duyệt:"}
              </p>

              <ul className="mt-3.5 space-y-2 text-xs text-ink-primary">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-income" />
                  <span>
                    {isEn
                      ? "Drops Account No., CCCD, owner name & bank headers"
                      : "Loại bỏ hoàn toàn Số TK, CCCD, họ tên & header ngân hàng"}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-income" />
                  <span>
                    {isEn
                      ? "Extracts only Date, Debit/Credit amount & clean note"
                      : "Chỉ trích xuất Ngày, Số tiền Thu/Chi & Nội dung giao dịch"}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-income" />
                  <span>
                    {isEn
                      ? "You review & approve every row before saving"
                      : "Bạn tự rà soát, gắn danh mục rồi mới xác nhận lưu"}
                  </span>
                </li>
              </ul>
            </div>

            <div className="relative z-10 mt-4 rounded-xl bg-income-bg px-3 py-2 text-center text-[11px] font-semibold text-income">
              {isEn
                ? "Raw file NEVER uploaded to Backend / DB"
                : "File gốc KHÔNG BAO GIỜ gửi lên BE / DB"}
            </div>
          </div>

          {/* Mũi tên dòng chảy động 2 */}
          <div
            aria-hidden="true"
            className="hidden items-center justify-center lg:col-span-1 lg:flex"
          >
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-income-bg">
              <div className="animate-landing-flow h-full w-1/2 rounded-full bg-income" />
            </div>
          </div>

          {/* Bước 3: Dữ liệu sạch */}
          <div className="flex flex-col justify-between rounded-[24px] border border-income-border bg-shell p-5 shadow-card lg:col-span-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-income-bg px-2.5 py-1 text-[11px] font-semibold text-income">
                <ShieldCheck className="size-3.5" />
                {isEn ? "Step 3 · Clean Output" : "Bước 3 · Dữ liệu sạch"}
              </span>

              <h3 className="mt-3 text-base font-semibold text-ink-primary">
                {isEn ? "Anonymized Transactions" : "Chỉ lưu giao dịch tối giản"}
              </h3>
              <p className="mt-1 text-xs text-ink-secondary">
                {isEn
                  ? "Ready for budgets, charts & deduplication:"
                  : "Sẵn sàng cho biểu đồ, ngân sách & chống trùng:"}
              </p>

              <div className="mt-4 space-y-2 rounded-2xl bg-surface p-3 text-xs">
                <div className="flex items-center justify-between text-[11px] text-ink-muted line-through">
                  <span>{isEn ? "Account No. / CCCD" : "Số TK / CCCD / Chủ thẻ"}</span>
                  <span className="font-semibold text-income">
                    {isEn ? "Removed" : "Đã loại bỏ"}
                  </span>
                </div>
                <div className="rounded-xl border border-income-border bg-income-bg/50 px-3 py-2 font-medium text-ink-primary">
                  {bank.cleanTx}
                </div>
              </div>
            </div>

            <p className="mt-4 text-[11px] text-ink-muted">
              {isEn
                ? "Protected against duplicates & Excel formula injection."
                : "Tự chống trùng lặp & vô hiệu hóa Formula Injection."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
