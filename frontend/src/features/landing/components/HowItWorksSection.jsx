import { FileSpreadsheet, PieChart, UserPlus } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function HowItWorksSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const steps = [
    {
      num: "01",
      icon: UserPlus,
      title: isEn ? "Create your free account" : "Tạo tài khoản miễn phí",
      desc: isEn
        ? "Sign up in seconds with email or Google and pick your default display currency (VND, USD, EUR…)."
        : "Đăng ký trong vài giây bằng email hoặc Google và chọn đơn vị tiền tệ mặc định của bạn.",
    },
    {
      num: "02",
      icon: FileSpreadsheet,
      title: isEn ? "Add wallets or import statements" : "Thêm ví hoặc nhập sao kê",
      desc: isEn
        ? "Set up Cash, Bank, E-wallet, Savings, or Credit Card accounts — or import Excel/CSV statements parsed locally in your browser."
        : "Tạo các ví Tiền mặt, Ngân hàng, Ví điện tử, Thẻ tín dụng hoặc nhập sao kê Excel/CSV được lọc ngay tại trình duyệt.",
    },
    {
      num: "03",
      icon: PieChart,
      title: isEn ? "Track cashflow & hit your goals" : "Theo dõi dòng tiền & lập kế hoạch",
      desc: isEn
        ? "Review net worth, spending composition, monthly budgets with 80% alerts, and savings goal progress from one dashboard."
        : "Xem tổng tài sản ròng, cơ cấu chi tiêu, ngân sách cảnh báo sớm 80% và tiến độ mục tiêu tiết kiệm trên một màn hình duy nhất.",
    },
  ];

  return (
    <section className="border-b border-border bg-canvas py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
            {isEn ? "HOW IT WORKS" : "CÁCH HOẠT ĐỘNG"}
          </p>
          <h2 className="font-editorial mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl lg:whitespace-nowrap lg:text-[36px]">
            {isEn
              ? "From scattered accounts to clarity in 3 steps"
              : "Từ các ví rời rạc đến bức tranh rõ ràng chỉ trong 3 bước"}
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="rounded-[16px] border border-border bg-surface-1 p-6 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-[12px] border border-brand-border bg-brand-soft text-brand">
                    <Icon className="size-5" strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-bold text-ink-muted">
                    {step.num}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink-primary">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
