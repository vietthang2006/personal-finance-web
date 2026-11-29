import { Outlet } from "react-router-dom";
import { PieChart, Target, TrendingUp, Wallet } from "lucide-react";

const VALUE_POINTS = [
  {
    icon: Wallet,
    title: "Theo dõi dòng tiền đa ví",
    desc: "Quản lý tiền mặt, ngân hàng, ví điện tử và thẻ tín dụng tập trung.",
  },
  {
    icon: PieChart,
    title: "Kiểm soát ngân sách chủ động",
    desc: "Phân bổ hạn mức từng danh mục và nhận cảnh báo sớm khi chạm trần.",
  },
  {
    icon: Target,
    title: "Hoàn thành mục tiêu tiết kiệm",
    desc: "Theo dõi tiến độ tích lũy và mức cần góp trung bình mỗi tháng.",
  },
];

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8 sm:px-6 lg:p-8">
      <div className="w-full max-w-[440px] lg:grid lg:max-w-5xl lg:grid-cols-12 lg:overflow-hidden lg:rounded-[32px] lg:bg-shell lg:shadow-shell">
        {/* Panel thương hiệu bên trái (Desktop >= 1024px) */}
        <section
          aria-label="Giới thiệu ứng dụng"
          className="relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:col-span-5 lg:flex"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 15%, rgb(167 154 255 / 0.45) 0%, transparent 45%), radial-gradient(circle at 88% 85%, rgb(139 123 242 / 0.45) 0%, transparent 50%), linear-gradient(155deg, #6C5CE7 0%, #513FCA 52%, #3928A8 100%)",
          }}
        >
          <div className="relative z-10 flex items-center gap-3">
            <span
              className="flex size-10 items-center justify-center rounded-xl bg-white/18 text-white backdrop-blur-xs"
              aria-hidden="true"
            >
              <TrendingUp className="size-5" strokeWidth={2} />
            </span>
            <span className="text-base font-semibold tracking-[-0.01em]">
              Chi tiêu cá nhân
            </span>
          </div>

          <div className="relative z-10 my-10 space-y-6">
            <div>
              <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-white">
                Làm chủ dòng tiền cá nhân rõ ràng mỗi ngày.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                Mọi ví, giao dịch, hạn mức chi tiêu và mục tiêu tiết kiệm trong một
                không gian gọn gàng.
              </p>
            </div>

            <ul className="space-y-4">
              {VALUE_POINTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3.5">
                    <span
                      className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-white/16 text-white"
                      aria-hidden="true"
                    >
                      <Icon className="size-[18px]" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-white/80">
                        {item.desc}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="relative z-10 text-xs text-white/70">
            Personal Finance Web
          </p>
        </section>

        {/* Vùng biểu mẫu xác thực */}
        <main className="flex flex-col justify-center lg:col-span-7 lg:bg-shell lg:p-12">
          {/* Logo rút gọn cho mobile/tablet (< 1024px) */}
          <div className="mb-6 flex flex-col items-center gap-2.5 text-center lg:hidden">
            <div
              className="flex size-11 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow"
              aria-hidden="true"
            >
              <TrendingUp className="size-5" strokeWidth={2} />
            </div>
            <h1 className="text-lg font-semibold tracking-[-0.01em] text-ink-primary">
              Chi tiêu cá nhân
            </h1>
          </div>

          <div className="w-full rounded-[24px] bg-shell p-6 shadow-card sm:p-8 lg:mx-auto lg:max-w-[400px] lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
