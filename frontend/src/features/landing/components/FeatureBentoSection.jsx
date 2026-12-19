import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowRight,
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
  const [activeGroup, setActiveGroup] = useState("all");

  const groups = [
    { id: "all", label: isEn ? "All Modules (6)" : "Tất cả (6)" },
    { id: "cashflow", label: isEn ? "Wallets & Transactions" : "Ví & Giao dịch" },
    { id: "planning", label: isEn ? "Budgets & Goals" : "Ngân sách & Mục tiêu" },
    { id: "privacy", label: isEn ? "Statements & Experience" : "Sao kê & Trải nghiệm" },
  ];

  const features = [
    {
      group: "cashflow",
      icon: ArrowLeftRight,
      title: isEn ? "Multi-Wallet & 2-Way VCB FX" : "Đa ví & Tỷ giá VCB 2 chiều",
      points: isEn
        ? [
            "Manage Cash, Bank, E-Wallet, Savings & Credit Cards.",
            "Live Vietcombank 2-way & cross-currency conversion (VND, USD, EUR, GBP…).",
          ]
        : [
            "Quản lý Tiền mặt, Ngân hàng, Ví điện tử, Tiết kiệm & Thẻ tín dụng.",
            "Đồng bộ tỷ giá VCB 2 chiều & tỷ giá chéo chuẩn xác.",
          ],
    },
    {
      group: "privacy",
      icon: FileSpreadsheet,
      title: isEn ? "Multi-Bank Statement Import" : "Nhập sao kê đa ngân hàng",
      points: isEn
        ? [
            "Supports CSV/XLSX from Vietcombank, Techcombank, BIDV, VietinBank & standard template.",
            "Raw file sanitized locally in browser; cleaned rows staged for 24h review.",
          ]
        : [
            "Hỗ trợ CSV/XLSX từ Vietcombank, Techcombank, BIDV, VietinBank và mẫu chuẩn.",
            "File gốc lọc định danh tại trình duyệt; chỉ lưu nháp dòng sạch 24h để đối soát.",
          ],
    },
    {
      group: "planning",
      icon: PieChart,
      title: isEn ? "Smart Budgets & Early Alerts" : "Ngân sách & Cảnh báo sớm",
      points: isEn
        ? [
            "Set monthly, quarterly, yearly, or custom category limits.",
            "Visual gauges alert automatically at 80% threshold and 100% cap.",
          ]
        : [
            "Thiết lập hạn mức theo tháng, quý, năm hoặc kỳ tùy chỉnh.",
            "Tiến độ tự cảnh báo khi chạm ngưỡng 80% hoặc vượt hạn mức.",
          ],
    },
    {
      group: "planning",
      icon: Target,
      title: isEn ? "Atomic Savings Goals" : "Mục tiêu tiết kiệm",
      points: isEn
        ? [
            "Auto-calculates monthly target contribution & remaining balance.",
            "Deduct funds directly from active wallets with full audit history.",
          ]
        : [
            "Tự động tính mức cần tích lũy mỗi tháng theo hạn hoàn thành.",
            "Trích quỹ trực tiếp từ ví đang hoạt động, đồng bộ sổ cái tức thì.",
          ],
    },
    {
      group: "cashflow",
      icon: ReceiptText,
      title: isEn ? "Transactions, Tags & Receipts" : "Giao dịch, Nhãn & Hóa đơn",
      points: isEn
        ? [
            "2-level parent/child categories, color tags & cross-currency transfers.",
            "Attach up to 5 verified JPG/PNG/PDF receipts per transaction.",
          ]
        : [
            "Phân loại danh mục Cha/Con 2 tầng, gắn nhãn màu & chuyển khoản chéo.",
            "Đính kèm tối đa 5 hóa đơn ảnh/PDF cho từng giao dịch.",
          ],
    },
    {
      group: "privacy",
      icon: Globe,
      title: isEn ? "Light/Dark & Bilingual VI/EN" : "Sáng/Tối & Song ngữ VI/EN",
      points: isEn
        ? [
            "Switch seamlessly between calm Light Mode and Deep Slate Dark Mode.",
            "Full Vietnamese and English localization across desktop & mobile.",
          ]
        : [
            "Chuyển đổi mượt mà giữa giao diện Sáng dịu mắt và chế độ Tối.",
            "Hỗ trợ trọn vẹn Tiếng Việt & Tiếng Anh trên máy tính và di động.",
          ],
    },
  ];

  const visibleFeatures =
    activeGroup === "all"
      ? features
      : features.filter((f) => f.group === activeGroup);

  return (
    <section id="features" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
              {isEn ? "CORE CAPABILITIES" : "TÍNH NĂNG CỐT LÕI"}
            </p>
            <h2 className="font-editorial mt-2 text-3xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-4xl">
              {isEn
                ? "Everything you need to manage money with confidence"
                : "Mọi công cụ quản lý tài chính trong một trải nghiệm thống nhất"}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label={isEn ? "Filter feature modules" : "Lọc nhóm tính năng"}
            className="flex flex-wrap items-center gap-2"
          >
            {groups.map((grp) => {
              const active = activeGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveGroup(grp.id)}
                  className={[
                    "cursor-pointer rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors duration-150",
                    active
                      ? "border-brand bg-brand text-[var(--color-brand-ink)]"
                      : "border-border bg-surface-1 text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                  ].join(" ")}
                >
                  {grp.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleFeatures.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="animate-slab-in group flex flex-col justify-between rounded-[16px] border border-border bg-surface-1 p-6 shadow-card transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-card-hover"
              >
                <div>
                  <span
                    className="inline-flex size-10 items-center justify-center rounded-[12px] border border-brand-border bg-brand-soft text-brand"
                    aria-hidden="true"
                  >
                    <Icon className="size-5" strokeWidth={1.85} />
                  </span>

                  <h3 className="mt-4 text-base font-semibold text-ink-primary">
                    {item.title}
                  </h3>

                  <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-ink-secondary">
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <span aria-hidden="true" className="font-bold text-brand">
                          •
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 border-t border-border-soft pt-3.5">
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 transition-colors group-hover:underline"
                  >
                    <span>{isEn ? "Try this feature" : "Trải nghiệm ngay"}</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
