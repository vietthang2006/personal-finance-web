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
          q: "Are my raw bank statement files uploaded to your server or database?",
          a: "No. Statement files from Vietcombank, MB Bank, Techcombank, BIDV, or VietinBank are parsed locally inside your browser (Frontend). Sensitive headers like account numbers, personal IDs, and owner details are stripped on your device — only clean transaction rows you explicitly review and confirm are saved.",
        },
        {
          q: "Which Vietnamese banks and file formats are supported?",
          a: "You can import Excel (.xlsx/.xls) and CSV (.csv) statements from Vietcombank, MB Bank, Techcombank, BIDV, VietinBank, or any bank using our standard CSV template.",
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
          q: "File sao kê ngân hàng của tôi có bị gửi về Backend hay lưu vào DB không?",
          a: "Không. Toàn bộ quá trình đọc file sao kê (Vietcombank, MB Bank, Techcombank, BIDV, VietinBank) được xử lý thủ công ngay trên trình duyệt (Frontend). Các thông tin nhạy cảm như số tài khoản, CCCD, tên chủ thẻ bị loại bỏ tại chỗ — chỉ những dòng giao dịch sạch do chính bạn kiểm duyệt mới được ghi nhận.",
        },
        {
          q: "Hệ thống hỗ trợ sao kê từ những ngân hàng và định dạng nào?",
          a: "Hỗ trợ nhập file Excel (.xlsx/.xls) và CSV (.csv) từ các ngân hàng phổ biến như Vietcombank, MB Bank, Techcombank, BIDV, VietinBank cùng mẫu CSV chuẩn dùng chung cho mọi ngân hàng khác.",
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
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-ink-primary sm:text-4xl">
              {isEn ? "Frequently Asked Questions" : "Câu hỏi thường gặp"}
            </h2>
            <p className="mt-2.5 text-sm text-ink-secondary">
              {isEn
                ? "Clear answers about privacy, bank statements, and features."
                : "Giải đáp nhanh về bảo mật sao kê, đa ngân hàng và cách sử dụng."}
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {faqs.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-border-soft bg-shell transition-colors"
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
                    <div className="border-t border-border-soft px-5 py-4 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Banner CTA cuối trang */}
      <section className="pb-16 sm:pb-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div
            className="relative overflow-hidden rounded-[32px] p-8 text-center text-white shadow-shell sm:p-12"
            style={{
              backgroundImage:
                "radial-gradient(circle at 15% 20%, rgb(167 154 255 / 0.4) 0%, transparent 45%), radial-gradient(circle at 85% 85%, rgb(139 123 242 / 0.35) 0%, transparent 50%), linear-gradient(145deg, #6C5CE7 0%, #513FCA 55%, #3928A8 100%)",
            }}
          >
            <div className="relative z-10 mx-auto max-w-2xl space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                <Lock className="size-3.5" />
                <span>
                  {isEn ? "Safe · Private · Ready in 30 seconds" : "An toàn · Riêng tư · Bắt đầu trong 30 giây"}
                </span>
              </div>

              <h2 className="text-2xl font-bold tracking-[-0.02em] sm:text-4xl">
                {isEn
                  ? "Ready to take control of your cashflow?"
                  : "Sẵn sàng kiểm soát tài chính cá nhân của bạn?"}
              </h2>

              <p className="text-sm leading-relaxed text-white/85 sm:text-base">
                {isEn
                  ? "Create your free account or sign in to access your multi-wallet dashboard."
                  : "Tạo tài khoản miễn phí hoặc đăng nhập để bắt đầu theo dõi ví, sao kê và mục tiêu tiết kiệm ngay hôm nay."}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  to="/register"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#3928A8] shadow-card transition-transform hover:-translate-y-0.5"
                >
                  <span>{isEn ? "Register free" : "Đăng ký miễn phí"}</span>
                  <ArrowRight className="size-4" strokeWidth={2} />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/30 bg-white/12 px-6 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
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
                ? "FINP · Client-side statement privacy"
                : "FINP · Bảo mật sao kê trực tiếp tại trình duyệt"}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
