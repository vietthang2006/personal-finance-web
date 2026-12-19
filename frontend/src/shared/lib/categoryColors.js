import {
  Briefcase,
  Car,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  PiggyBank,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Zap,
} from "lucide-react";

/**
 * 10-color palette inspired by Okabe-Ito & Revolut — distinguishable even under
 * color-vision deficiency, deterministic per category name.
 */
export const CATEGORY_PALETTE = [
  { key: "teal", hex: "#278A70", bg: "rgb(39 138 112 / 0.12)", border: "rgb(39 138 112 / 0.28)", text: "#20745E" },
  { key: "blue", hex: "#6F9FCE", bg: "rgb(111 159 206 / 0.14)", border: "rgb(111 159 206 / 0.30)", text: "#4B7EB0" },
  { key: "coral", hex: "#D77F79", bg: "rgb(215 127 121 / 0.14)", border: "rgb(215 127 121 / 0.30)", text: "#C15E57" },
  { key: "amber", hex: "#D6A34A", bg: "rgb(214 163 74 / 0.14)", border: "rgb(214 163 74 / 0.30)", text: "#A87822" },
  { key: "violet", hex: "#9A82BD", bg: "rgb(154 130 189 / 0.14)", border: "rgb(154 130 189 / 0.30)", text: "#7B61A3" },
  { key: "rose", hex: "#C97A92", bg: "rgb(201 122 146 / 0.14)", border: "rgb(201 122 146 / 0.30)", text: "#A95B73" },
  { key: "sage", hex: "#65A6A0", bg: "rgb(101 166 160 / 0.14)", border: "rgb(101 166 160 / 0.30)", text: "#45857F" },
  { key: "steel", hex: "#648CC3", bg: "rgb(100 140 195 / 0.14)", border: "rgb(100 140 195 / 0.30)", text: "#486FA6" },
  { key: "olive", hex: "#7FA15E", bg: "rgb(127 161 94 / 0.14)", border: "rgb(127 161 94 / 0.30)", text: "#5E7F3E" },
  { key: "slate", hex: "#8794A5", bg: "rgb(135 148 165 / 0.14)", border: "rgb(135 148 165 / 0.30)", text: "#667486" },
];

const KEYWORD_META = [
  { match: /ăn|food|dining|cà phê|coffee|nhà hàng/i, icon: Utensils, paletteIndex: 2 },
  { match: /di chuyển|transport|xăng|grab|xe/i, icon: Car, paletteIndex: 1 },
  { match: /mua sắm|shopping|quần áo|siêu thị/i, icon: ShoppingBag, paletteIndex: 5 },
  { match: /nhà|housing|thuê|rent|điện|nước|hóa đơn|bill|utilit/i, icon: Home, paletteIndex: 3 },
  { match: /sức khỏe|health|y tế|thuốc/i, icon: HeartPulse, paletteIndex: 0 },
  { match: /giải trí|entertain|phim|du lịch|travel/i, icon: Film, paletteIndex: 6 },
  { match: /giáo dục|education|học/i, icon: GraduationCap, paletteIndex: 4 },
  { match: /tiết kiệm|saving|mục tiêu|goal/i, icon: PiggyBank, paletteIndex: 0 },
  { match: /lương|salary|thưởng|bonus|thu nhập|income/i, icon: Briefcase, paletteIndex: 0 },
  { match: /đầu tư|invest|lãi|interest/i, icon: TrendingUp, paletteIndex: 8 },
  { match: /dịch vụ|service|internet/i, icon: Zap, paletteIndex: 7 },
];

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Deterministic color + icon for any category name (VI or EN).
 */
export function getCategoryVisual(categoryName) {
  const raw = String(categoryName ?? "").trim();
  if (!raw) {
    return { ...CATEGORY_PALETTE[9], Icon: Tag };
  }
  for (const item of KEYWORD_META) {
    if (item.match.test(raw)) {
      return { ...CATEGORY_PALETTE[item.paletteIndex], Icon: item.icon };
    }
  }
  const idx = hashString(raw.toLowerCase()) % CATEGORY_PALETTE.length;
  return { ...CATEGORY_PALETTE[idx], Icon: Sparkles };
}
