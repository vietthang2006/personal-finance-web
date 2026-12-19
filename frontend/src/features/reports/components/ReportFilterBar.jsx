import { X } from "lucide-react";
import { ActiveFilterBar, Button, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { translateCategoryName } from "@/shared/lib/categoryLabels";

export default function ReportFilterBar({
  tab,
  granularity,
  accountId,
  categoryId,
  accounts = [],
  categories = [],
  onFilterChange,
  onClearAll,
  drillChips = [],
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const filteredCategories = categories.filter((c) => {
    if (tab === "spending") return c.kind === "expense";
    if (tab === "income") return c.kind === "income";
    return true;
  });

  const hasFilters = Boolean(accountId || categoryId || drillChips.length > 0);

  return (
    <div className="space-y-3 rounded-[14px] border border-border bg-surface-1 p-4 shadow-2xs">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-36 flex-1 sm:flex-none">
          <Select
            id="rep-granularity"
            label={isEn ? "Group by" : "Nhóm theo kỳ"}
            size="sm"
            value={granularity}
            onChange={(e) => onFilterChange({ granularity: e.target.value })}
          >
            <option value="day">{isEn ? "Day" : "Ngày"}</option>
            <option value="week">{isEn ? "Week" : "Tuần"}</option>
            <option value="month">{isEn ? "Month" : "Tháng"}</option>
            <option value="quarter">{isEn ? "Quarter" : "Quý"}</option>
          </Select>
        </div>

        <div className="min-w-44 flex-1 sm:flex-none">
          <Select
            id="rep-account"
            label={isEn ? "Wallet" : "Ví / Tài khoản"}
            size="sm"
            value={accountId}
            onChange={(e) => onFilterChange({ account_id: e.target.value })}
          >
            <option value="">{isEn ? "All wallets" : "Tất cả ví"}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency_code})
              </option>
            ))}
          </Select>
        </div>

        <div className="min-w-44 flex-1 sm:flex-none">
          <Select
            id="rep-category"
            label={isEn ? "Category" : "Danh mục"}
            size="sm"
            value={categoryId}
            onChange={(e) => onFilterChange({ category_id: e.target.value })}
          >
            <option value="">{isEn ? "All categories" : "Tất cả danh mục"}</option>
            {filteredCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {translateCategoryName(c.name, c.code, lang)}
              </option>
            ))}
          </Select>
        </div>

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={onClearAll}>
            <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>{isEn ? "Clear filters" : "Xóa lọc"}</span>
          </Button>
        )}
      </div>

      <ActiveFilterBar
        chips={drillChips}
        onClearAll={onClearAll}
        clearLabel={isEn ? "Clear all" : "Xóa tất cả"}
      />
    </div>
  );
}
