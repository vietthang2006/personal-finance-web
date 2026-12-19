import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function SecurityFaqSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [openIdx, setOpenIdx] = useState(0);

  const faqs = isEn
    ? [
        {
          q: "Are my raw bank statement files uploaded to your server?",
          a: "No. Statement files from Vietcombank, Techcombank, BIDV, and VietinBank are parsed locally inside your browser to strip account numbers, personal IDs, and owner headers. Only the cleaned transaction rows are sent to create a temporary 24-hour staged draft for duplicate checking and your final confirmation.",
        },
        {
          q: "Which Vietnamese banks and file formats are supported?",
          a: "You can import Excel (.xlsx/.xls) and CSV (.csv) statements from Vietcombank, Techcombank, BIDV, and VietinBank, or any other bank using our standard CSV/XLSX template.",
        },
        {
          q: "How does multi-currency conversion work?",
          a: "You can create wallets in VND, USD, EUR, GBP, JPY, and more. Exchange rates sync directly from Vietcombank (VCB) with 2-way and cross-currency calculation so your net worth, cashflow, budgets, and goals stay accurate.",
        },
        {
          q: "Is Personal Finance Web free to use?",
          a: "Yes! You can register a free account in seconds and immediately start tracking wallets, budgets, statements, and savings goals.",
        },
      ]
    : [
        {
          q: "File sao kê gốc của tôi có bị tải lên máy chủ không?",
          a: "Không. Tệp sao kê từ Vietcombank, Techcombank, BIDV và VietinBank được phân tích ngay trên trình duyệt để lọc bỏ số tài khoản, CCCD và thông tin chủ thẻ. Chỉ các dòng giao dịch đã làm sạch mới được gửi tạo bản nháp tạm trong 24 giờ để chống trùng lặp và chờ bạn xác nhận ghi sổ.",
        },
        {
          q: "Hệ thống hỗ trợ sao kê từ những ngân hàng và định dạng nào?",
          a: "Hỗ trợ nhập tệp Excel (.xlsx/.xls) và CSV (.csv) từ 4 ngân hàng Vietcombank, Techcombank, BIDV, VietinBank cùng mẫu chuẩn CSV/XLSX dùng chung cho mọi ngân hàng khác.",
        },
        {
          q: "Tính năng quy đổi đa tiền tệ hoạt động thế nào?",
          a: "Bạn có thể tạo ví bằng VND, USD, EUR, GBP, JPY… Hệ thống đồng bộ tỷ giá trực tiếp từ Vietcombank (VCB) với quy đổi 2 chiều và tỷ giá chéo, hiển thị song song số tiền gốc và số tiền quy đổi trên Tổng quan, Ngân sách và Mục tiêu.",
        },
        {
          q: "Đăng ký và sử dụng có mất phí không?",
          a: "Hoàn toàn miễn phí. Bạn chỉ cần tạo tài khoản để bắt đầu quản lý ví, ngân sách, mục tiêu tiết kiệm và nhập sao kê ngay lập tức.",
        },
      ];

  return (
    <>
      <section id="faq" className="py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.18em] text-brand-700 uppercase">
              {isEn ? "GUIDES & ANSWERS" : "HƯỚNG DẪN & HỎI ĐÁP"}
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-[-0.01em] text-ink-primary sm:text-5xl">
              {isEn ? "Frequently Asked Questions" : "Câu Hỏi Thường Gặp"}
            </h2>
            <p className="mt-2.5 text-sm text-ink-secondary">
              {isEn
                ? "Clear answers about privacy, bank statements, and features."
                : "Giải đáp rõ ràng về bảo mật sao kê tại trình duyệt, đa ngân hàng và cách vận hành."}
            </p>
          </div>

          <div className="mt-10 space-y-2.5">
            {faqs.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className={[
                    "overflow-hidden rounded-none border bg-shell transition-colors",
                    isOpen
                      ? "border-border-strong border-l-[3px] border-l-brand-500"
                      : "border-border-soft hover:border-border",
                  ].join(" ")}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-ink-primary hover:bg-surface/60"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={[
                        "size-4 shrink-0 text-ink-muted transition-transform duration-200",
                        isOpen ? "rotate-180 text-brand-700" : "",
                      ].join(" ")}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border-soft bg-surface/40 px-5 py-4 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Khối CTA Kiến trúc Lam chéo Brunswick Green cuối trang (Ảnh 1 Monestra × Nút MoMo) */}
      <section className="pb-16 sm:pb-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="bg-diagonal-louvers relative overflow-hidden rounded-none border border-[#2FE3AC]/40 p-8 text-center text-[#F0FAF6] shadow-shell sm:p-12">
            <div
              aria-hidden="true"
              className="animate-fluted-sweep pointer-events-none absolute -inset-y-10 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#2FE3AC]/12 to-transparent"
            />

            <div className="relative z-10 mx-auto max-w-2xl space-y-5">
              <div className="momo-neon-badge inline-flex items-center gap-2 px-3.5 py-1 text-xs font-semibold">
                <Lock className="size-3.5 text-[#4FF2BF]" />
                <span>
                  {isEn
                    ? "SAFE · PRIVATE · READY IN 30 SECONDS"
                    : "AN TOÀN · RIÊNG TƯ · SẴN SÀNG TRONG 30 GIÂY"}
                </span>
              </div>

              <h2 className="font-display text-3xl font-bold tracking-[-0.01em] text-white sm:text-5xl">
                {isEn
                  ? "Ready to command your personal finances?"
                  : "Sẵn sàng làm chủ bức tranh tài chính của bạn?"}
              </h2>

              <p className="text-sm leading-relaxed text-[#C4DDD5] sm:text-base">
                {isEn
                  ? "Open your free Finance Hub or sign in to access your multi-wallet ledger today."
                  : "Mở tài khoản miễn phí hoặc đăng nhập để quản lý đa ví, lọc sao kê an toàn và theo dõi mục tiêu tích lũy ngay hôm nay."}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  to="/register"
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[#52F6C3]/60 bg-[#15C992] px-6 text-sm font-bold text-[#041510] shadow-glow transition-transform hover:-translate-y-0.5 hover:bg-[#2BE3A8]"
                >
                  <span>{isEn ? "Register free" : "Đăng ký miễn phí"}</span>
                  <ArrowRight className="size-4" strokeWidth={2.2} />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[#2FE3AC]/35 bg-[#07211B]/80 px-6 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:border-[#52F6C3] hover:bg-[#0C4137]"
                >
                  <span>{isEn ? "Sign in" : "Đăng nhập"}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border-soft bg-shell py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-ink-muted sm:px-6 lg:px-8">
          <BrandLogo size="sm" />

          <div className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-income" />
            <span>
              {isEn
                ? "FINP · Client-side statement privacy & multi-currency ledger"
                : "FINP · Bảo mật sao kê trực tiếp tại trình duyệt & sổ cái đa tiền tệ"}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
