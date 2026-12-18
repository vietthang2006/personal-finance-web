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
  { key: "aurora", hex: "#2EE6A6", bg: "rgb(46 230 166 / 0.14)", border: "rgb(46 230 166 / 0.32)", text: "#10B981" },
  { key: "cyan", hex: "#22C3E6", bg: "rgb(34 195 230 / 0.14)", border: "rgb(34 195 230 / 0.32)", text: "#0EA5E9" },
  { key: "coral", hex: "#FF7A6B", bg: "rgb(255 122 107 / 0.14)", border: "rgb(255 122 107 / 0.32)", text: "#EA580C" },
  { key: "amber", hex: "#F59E0B", bg: "rgb(245 158 11 / 0.14)", border: "rgb(245 158 11 / 0.32)", text: "#D97706" },
  { key: "indigo", hex: "#6366F1", bg: "rgb(99 102 241 / 0.14)", border: "rgb(99 102 241 / 0.32)", text: "#6366F1" },
  { key: "rose", hex: "#EC4899", bg: "rgb(236 72 153 / 0.14)", border: "rgb(236 72 153 / 0.32)", text: "#DB2777" },
  { key: "violet", hex: "#A855F7", bg: "rgb(168 85 247 / 0.14)", border: "rgb(168 85 247 / 0.32)", text: "#9333EA" },
  { key: "blue", hex: "#3B82F6", bg: "rgb(59 130 246 / 0.14)", border: "rgb(59 130 246 / 0.32)", text: "#2563EB" },
  { key: "lime", hex: "#84CC16", bg: "rgb(132 204 22 / 0.14)", border: "rgb(132 204 22 / 0.32)", text: "#65A30D" },
  { key: "slate", hex: "#94A3B8", bg: "rgb(148 163 184 / 0.14)", border: "rgb(148 163 184 / 0.30)", text: "#64748B" },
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
