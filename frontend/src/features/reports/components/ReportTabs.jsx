import { SegmentedControl } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function ReportTabs({ value, onChange }) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  return (
    <SegmentedControl
      ariaLabel={isEn ? "Report sections" : "Phân nhóm báo cáo"}
      value={value}
      onChange={onChange}
      options={[
        { value: "cashflow", label: isEn ? "Cash Flow" : "Dòng tiền" },
        { value: "spending", label: isEn ? "Spending" : "Chi tiêu" },
        { value: "income", label: isEn ? "Income" : "Thu nhập" },
      ]}
    />
  );
}
