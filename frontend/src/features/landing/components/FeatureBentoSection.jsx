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
    { id: "all", label: isEn ? "All Modules (6)" : "Tất cả tiện ích (6)" },
    { id: "cashflow", label: isEn ? "Wallets & Transactions" : "Đa Ví & Sổ Thu Chi" },
    { id: "planning", label: isEn ? "Budgets & Savings" : "Ngân sách & Tích lũy" },
    { id: "privacy", label: isEn ? "Statements & Experience" : "Sao kê & Trải nghiệm" },
  ];

  const features = [
    {
      group: "cashflow",
      code: "MOD · 01",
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
      code: "MOD · 02",
      icon: FileSpreadsheet,
      title: isEn ? "Multi-Bank Statement Import" : "Nhập sao kê đa ngân hàng",
      points: isEn
        ? [
            "Supports CSV/XLSX from Vietcombank, Techcombank, BIDV, VietinBank & standard template.",
            "Raw file sanitized locally in browser; cleaned rows staged for 24h review.",
          ]
        : [
            "Hỗ trợ CSV/XLSX từ Vietcombank, Techcombank, BIDV, VietinBank và mẫu chuẩn.",
            "File gốc lọc định danh tại trình duyệt; chỉ lưu nháp dòng sạch trong 24h để đối soát.",
          ],
    },
    {
      group: "planning",
      code: "MOD · 03",
      icon: PieChart,
      title: isEn ? "Smart Budgets & Early Alerts" : "Ngân sách & Cảnh báo sớm",
      points: isEn
        ? [
            "Set monthly, quarterly, yearly, or custom category limits.",
            "Visual gauges alert automatically at 80% threshold and 100% cap.",
          ]
        : [
            "Thiết lập hạn mức theo tháng, quý, năm hoặc kỳ tùy chỉnh.",
            "Đồng hồ tiến độ tự cảnh báo khi chạm ngưỡng 80% hoặc vượt trần.",
          ],
    },
    {
      group: "planning",
      code: "MOD · 04",
      icon: Target,
      title: isEn ? "Atomic Savings Goals" : "Mục tiêu tiết kiệm nguyên tử",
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
      code: "MOD · 05",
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
      code: "MOD · 06",
      icon: Globe,
      title: isEn ? "Dark/Light & Bilingual VI/EN" : "Sáng/Tối & Song ngữ VI/EN",
      points: isEn
        ? [
            "Switch seamlessly between Brunswick Obsidian Dark and Mint-Ivory Light.",
            "Full Vietnamese and English localization across desktop & mobile.",
          ]
        : [
            "Chuyển đổi tức thì giữa chế độ Tối Brunswick và Sáng dịu mắt.",
            "Hỗ trợ trọn vẹn Tiếng Việt & Tiếng Anh trên cả máy tính và di động.",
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
            <p className="text-xs font-bold tracking-[0.18em] text-brand-700 uppercase">
              {isEn ? "ECOSYSTEM EXPLORER" : "KHÁM PHÁ HỆ SINH THÁI TÍNH NĂNG"}
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-[-0.01em] text-ink-primary sm:text-5xl">
              {isEn
                ? "Every Financial Tool in One Sharp Workspace"
                : "Mọi Tiện Ích Quản Lý Tiền Trong Một Chạm"}
            </h2>
          </div>

          {/* Bộ nút lọc phân khu tương tác kiểu Super-App MoMo */}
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
                    "cursor-pointer rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-all duration-200",
                    active
                      ? "border-[#2FE3AC]/45 bg-brand-gradient text-white shadow-glow"
                      : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                  ].join(" ")}
                >
                  {grp.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lưới Thẻ 2 Tầng Vuông 0px sắc cạnh */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleFeatures.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="animate-slab-in group flex flex-col justify-between rounded-none border border-border bg-shell shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-border-strong hover:shadow-card-hover"
              >
                <div>
                  {/* Header Band màu Brunswick Green (#0C4137) */}
                  <div className="card-tier-header flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex size-8 items-center justify-center rounded-none border border-[#2FE3AC]/35 bg-[#072620] text-[#4FF2BF]"
                        aria-hidden="true"
                      >
                        <Icon className="size-4" strokeWidth={1.9} />
                      </span>
                      <h3 className="text-[15px] font-bold text-white">
                        {item.title}
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] font-semibold tracking-wider text-[#8CCBB7]">
                      {item.code}
                    </span>
                  </div>

                  {/* Nội dung thân thẻ */}
                  <ul className="space-y-2.5 p-5 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="font-mono font-bold text-brand-700"
                        >
                          →
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-border-soft px-5 py-3">
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 transition-colors group-hover:underline"
                  >
                    <span>{isEn ? "Experience now" : "Trải nghiệm tính năng"}</span>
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
