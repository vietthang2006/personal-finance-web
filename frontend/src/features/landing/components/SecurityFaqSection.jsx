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
          q: "Is FINP free to use?",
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
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
              {isEn ? "GUIDES & ANSWERS" : "HƯỚNG DẪN & HỎI ĐÁP"}
            </p>
            <h2 className="font-editorial mt-2 text-3xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-4xl">
              {isEn ? "Frequently Asked Questions" : "Câu hỏi thường gặp"}
            </h2>
            <p className="mt-2.5 text-sm text-ink-secondary">
              {isEn
                ? "Clear answers about privacy, bank statements, and features."
                : "Giải đáp rõ ràng về bảo mật sao kê tại trình duyệt, đa ngân hàng và cách vận hành."}
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {faqs.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className={[
                    "overflow-hidden rounded-[14px] border bg-surface-1 transition-colors",
                    isOpen
                      ? "border-brand-border shadow-xs"
                      : "border-border hover:border-border-strong",
                  ].join(" ")}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-ink-primary hover:bg-surface-2/70"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={[
                        "size-4 shrink-0 text-ink-muted transition-transform duration-200",
                        isOpen ? "rotate-180 text-brand" : "",
                      ].join(" ")}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border-soft bg-surface-2/50 px-5 py-4 text-[13px] leading-relaxed text-ink-secondary">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="pb-16 sm:pb-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[24px] bg-[#16382E] p-8 text-center text-[#F2F7F5] shadow-shell sm:p-14">
            <div className="relative z-10 mx-auto max-w-5xl space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-[#CBE0D8]">
                <Lock className="size-3.5 text-[#9ED2C0]" />
                <span>
                  {isEn
                    ? "Private · Transparent · Free to start"
                    : "Riêng tư · Minh bạch · Miễn phí bắt đầu"}
                </span>
              </div>

              <h2 className="font-editorial text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl lg:whitespace-nowrap lg:text-[36px]">
                {isEn
                  ? "Ready to bring calm clarity to your finances?"
                  : "Sẵn sàng làm chủ bức tranh tài chính của bạn?"}
              </h2>

              <p className="mx-auto max-w-4xl text-sm leading-relaxed text-[#CBE0D8] sm:text-[15px] lg:whitespace-nowrap">
                {isEn
                  ? "Create your free account or sign in to manage wallets, budgets, statements, and savings goals today."
                  : "Mở tài khoản miễn phí hoặc đăng nhập để quản lý đa ví, lọc sao kê an toàn và theo dõi mục tiêu tích lũy ngay hôm nay."}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  to="/register"
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-white px-6 text-sm font-semibold text-[#16382E] transition-colors hover:bg-[#EAF5F1]"
                >
                  <span>{isEn ? "Register free" : "Đăng ký miễn phí"}</span>
                  <ArrowRight className="size-4" strokeWidth={2} />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-white/25 bg-white/10 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/18"
                >
                  <span>{isEn ? "Sign in" : "Đăng nhập"}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-surface-1 py-8">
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
