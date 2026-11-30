import {
  ArrowLeftRight,
  FileSpreadsheet,
  Globe,
  PieChart,
  ReceiptText,
  Target,
} from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function FeatureBentoSection() {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const features = [
    {
      icon: ArrowLeftRight,
      tint: "bg-kpi-lavender text-brand-700",
      title: isEn ? "Multi-Wallet & 2-Way VCB FX" : "Đa ví & Tỷ giá VCB 2 chiều",
      desc: isEn
        ? "Manage cash, bank accounts, e-wallets, and credit cards across VND, USD, EUR, GBP with real-time Vietcombank cross-currency conversion."
        : "Quản lý tiền mặt, ngân hàng, ví điện tử và thẻ tín dụng đa tiền tệ (VND, USD, EUR, GBP…) kèm đồng bộ tỷ giá VCB 2 chiều & tỷ giá chéo.",
    },
    {
      icon: FileSpreadsheet,
      tint: "bg-kpi-mint text-income",
      title: isEn ? "Multi-Bank Statement Import" : "Nhập sao kê đa ngân hàng",
      desc: isEn
        ? "Import CSV/XLSX from Vietcombank, MB Bank, Techcombank, BIDV, and VietinBank — sanitized in-browser with automatic duplicate filtering."
        : "Hỗ trợ sao kê CSV/XLSX từ Vietcombank, MB Bank, Techcombank, BIDV, VietinBank — lọc dữ liệu nhạy cảm ngay tại trình duyệt & chống trùng.",
    },
    {
      icon: PieChart,
      tint: "bg-kpi-peach text-expense",
      title: isEn ? "Smart Budgets & Early Alerts" : "Ngân sách & Cảnh báo sớm",
      desc: isEn
        ? "Set monthly or custom category limits with visual radial gauges that alert you automatically at 80% warning and 100% exceeded."
        : "Thiết lập hạn mức theo tháng/kỳ và từng danh mục kèm đồng hồ tiến độ trực quan, tự động cảnh báo khi chạm ngưỡng 80% hoặc vượt trần.",
    },
    {
      icon: Target,
      tint: "bg-kpi-violet text-brand-700",
      title: isEn ? "Savings Goals Tracker" : "Mục tiêu tiết kiệm thông minh",
      desc: isEn
        ? "Break down big financial milestones with recommended monthly contributions, contribution history, and dual-currency display."
        : "Theo dõi tiến độ tích lũy cho từng mục tiêu dài hạn, tự tính mức cần góp mỗi tháng và hiển thị song song tiền gốc & tiền quy đổi.",
    },
    {
      icon: ReceiptText,
      tint: "bg-transfer-bg text-transfer",
      title: isEn ? "Transactions, Tags & Receipts" : "Giao dịch, Nhãn & Hóa đơn",
      desc: isEn
        ? "Organize income and expenses with parent/child categories, color tags, internal transfers, and verified JPG/PNG/PDF receipt attachments."
        : "Ghi chép thu chi, chuyển khoản nội bộ, phân loại danh mục cha/con, gắn nhãn màu và đính kèm hóa đơn ảnh/PDF được kiểm duyệt an toàn.",
    },
    {
      icon: Globe,
      tint: "bg-brand-50 text-brand-700",
      title: isEn ? "Light/Dark Theme & VI/EN" : "Giao diện Sáng/Tối & Song ngữ",
      desc: isEn
        ? "Switch seamlessly between Light and Dark mode and toggle full Vietnamese or English UI across desktop and mobile."
        : "Chuyển đổi tức thì giữa chế độ Sáng/Tối dịu mắt và ngôn ngữ Tiếng Việt / Tiếng Anh trên mọi thiết bị.",
    },
  ];

  return (
    <section id="features" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-ink-primary sm:text-4xl">
            {isEn
              ? "Everything you need in one clean workspace"
              : "Mọi công cụ tài chính cá nhân trong một không gian gọn gàng"}
          </h2>
          <p className="mt-3 text-sm text-ink-secondary sm:text-base">
            {isEn
              ? "Designed for clarity, speed, and zero clutter — built around real daily money workflows."
              : "Thiết kế tinh gọn, trực quan và bám sát nhu cầu quản lý chi tiêu thực tế hàng ngày."}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="group rounded-[24px] border border-border-soft bg-shell p-6 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-card-hover"
              >
                <span
                  className={`inline-flex size-11 items-center justify-center rounded-2xl ${item.tint}`}
                  aria-hidden="true"
                >
                  <Icon className="size-5" strokeWidth={1.85} />
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink-primary">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                  {item.desc}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
