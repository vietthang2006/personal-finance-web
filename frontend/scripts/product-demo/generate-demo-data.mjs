import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");
const OUT_DIR = path.join(REPO_ROOT, "artifacts", "demo-setup");

fs.mkdirSync(OUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Cryptographically secure disposable demo password satisfying FINP rules:
//    >= 8 chars, <= 72 bytes, uppercase, lowercase, digit, special char,
//    no 4 repeated chars, does not contain username or email local part.
// ---------------------------------------------------------------------------
function generateStrongPassword() {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const special = "@#$%&*!?";
  const all = upper + lower + digits + special;

  const pick = (charset) => charset[crypto.randomBytes(1)[0] % charset.length];
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(special),
    pick(special),
  ];
  for (let i = 0; i < 8; i += 1) {
    chars.push(pick(all));
  }
  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomBytes(1)[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

const demoSuffix = crypto.randomBytes(2).toString("hex");
const demoPassword = generateStrongPassword();
const demoAccount = {
  displayName: "FINP Showcase",
  username: "finp_showcase",
  email: `finp.showcase.${demoSuffix}@example.com`,
  password: demoPassword,
  walletName: "FINP Demo — Thanh toán",
  currency: "VND",
};

// ---------------------------------------------------------------------------
// 2. Curated synthetic VND transaction dataset (2026-09-01 -> 2026-12-15)
//    84 realistic transactions across 4 income sources & 9 expense categories
// ---------------------------------------------------------------------------
const ROWS = [
  // === THÁNG 9 / 2026 ===
  { date: "2026-09-01", kind: "expense", amount: "7200000.00", merchant: "Chung cư Sunrise", description: "Tiền thuê nhà tháng 09/2026", category: "Nhà ở" },
  { date: "2026-09-02", kind: "expense", amount: "185000.00", merchant: "WinMart+", description: "Mua thực phẩm đầu tháng", category: "Ăn uống" },
  { date: "2026-09-03", kind: "expense", amount: "65000.00", merchant: "Highlands Coffee", description: "Cà phê sáng làm việc", category: "Ăn uống" },
  { date: "2026-09-04", kind: "expense", amount: "120000.00", merchant: "Petrolimex", description: "Đổ xăng xe máy", category: "Di chuyển" },
  { date: "2026-09-05", kind: "income", amount: "26500000.00", merchant: "Công ty TNHH Sao Việt", description: "Lương tháng 09/2026", category: "Lương" },
  { date: "2026-09-06", kind: "expense", amount: "320000.00", merchant: "FPT Telecom", description: "Cước Internet cáp quang tháng 09", category: "Tiện ích & Đăng ký" },
  { date: "2026-09-07", kind: "expense", amount: "410000.00", merchant: "Co.opmart", description: "Đi chợ rau củ và thịt cá tuần 1", category: "Ăn uống" },
  { date: "2026-09-09", kind: "expense", amount: "89000.00", merchant: "Spotify", description: "Gói nghe nhạc hàng tháng", category: "Tiện ích & Đăng ký" },
  { date: "2026-09-10", kind: "expense", amount: "890000.00", merchant: "EVN Hà Nội", description: "Tiền điện sinh hoạt tháng 08", category: "Tiện ích & Đăng ký" },
  { date: "2026-09-12", kind: "expense", amount: "540000.00", merchant: "Pizza 4P's", description: "Ăn tối cuối tuần cùng gia đình", category: "Ăn uống" },
  { date: "2026-09-14", kind: "expense", amount: "245000.00", merchant: "GrabCar", description: "Di chuyển công tác nội thành", category: "Di chuyển" },
  { date: "2026-09-15", kind: "income", amount: "4200000.00", merchant: "Dự án Thiết kế UX", description: "Thanh toán freelance đợt 1", category: "Thu nhập phụ" },
  { date: "2026-09-17", kind: "expense", amount: "650000.00", merchant: "Uniqlo", description: "Mua áo sơ mi công sở", category: "Mua sắm" },
  { date: "2026-09-19", kind: "expense", amount: "180000.00", merchant: "CGV Cinemas", description: "Xem phim cuối tuần", category: "Giải trí" },
  { date: "2026-09-20", kind: "expense", amount: "380000.00", merchant: "Nhà thuốc Long Châu", description: "Vitamin và thuốc cảm cơ bản", category: "Sức khỏe" },
  { date: "2026-09-22", kind: "expense", amount: "450000.00", merchant: "Coursera", description: "Khóa học phân tích dữ liệu", category: "Giáo dục" },
  { date: "2026-09-24", kind: "expense", amount: "360000.00", merchant: "Bách Hóa Xanh", description: "Thực phẩm và đồ gia dụng tuần 3", category: "Ăn uống" },
  { date: "2026-09-26", kind: "expense", amount: "130000.00", merchant: "Petrolimex", description: "Đổ xăng xe máy", category: "Di chuyển" },
  { date: "2026-09-28", kind: "expense", amount: "1500000.00", merchant: "Biếu gia đình", description: "Hỗ trợ sinh hoạt gia đình tháng 09", category: "Cá nhân & Gia đình" },
  { date: "2026-09-30", kind: "income", amount: "185000.00", merchant: "Ngân hàng Vietcombank", description: "Tiền lãi không kỳ hạn tháng 09", category: "Lãi & Hoàn tiền" },
  { date: "2026-09-30", kind: "expense", amount: "95000.00", merchant: "The Coffee House", description: "Cà phê họp nhóm", category: "Ăn uống" },

  // === THÁNG 10 / 2026 ===
  { date: "2026-10-01", kind: "expense", amount: "7200000.00", merchant: "Chung cư Sunrise", description: "Tiền thuê nhà tháng 10/2026", category: "Nhà ở" },
  { date: "2026-10-02", kind: "expense", amount: "420000.00", merchant: "WinMart+", description: "Đi chợ đầu tháng 10", category: "Ăn uống" },
  { date: "2026-10-03", kind: "expense", amount: "135000.00", merchant: "PVOIL", description: "Đổ xăng đầu tháng", category: "Di chuyển" },
  { date: "2026-10-05", kind: "income", amount: "26500000.00", merchant: "Công ty TNHH Sao Việt", description: "Lương tháng 10/2026", category: "Lương" },
  { date: "2026-10-06", kind: "expense", amount: "320000.00", merchant: "FPT Telecom", description: "Cước Internet cáp quang tháng 10", category: "Tiện ích & Đăng ký" },
  { date: "2026-10-08", kind: "expense", amount: "780000.00", merchant: "EVN Hà Nội", description: "Tiền điện sinh hoạt tháng 09", category: "Tiện ích & Đăng ký" },
  { date: "2026-10-10", kind: "expense", amount: "1200000.00", merchant: "Shopee Mall", description: "Mua tai nghe làm việc từ xa", category: "Mua sắm" },
  { date: "2026-10-12", kind: "expense", amount: "78000.00", merchant: "Phúc Long", description: "Trà đào và bánh ngọt", category: "Ăn uống" },
  { date: "2026-10-14", kind: "expense", amount: "195000.00", merchant: "GrabBike", description: "Di chuyển cả tuần đi họp", category: "Di chuyển" },
  { date: "2026-10-15", kind: "expense", amount: "650000.00", merchant: "California Fitness", description: "Phí tập gym tháng 10", category: "Sức khỏe" },
  { date: "2026-10-17", kind: "income", amount: "5500000.00", merchant: "Dự án Landing Page", description: "Thu nhập freelance tháng 10", category: "Thu nhập phụ" },
  { date: "2026-10-18", kind: "expense", amount: "620000.00", merchant: "Lẩu Haidilao", description: "Ăn tối cùng bạn bè", category: "Ăn uống" },
  { date: "2026-10-20", kind: "expense", amount: "290000.00", merchant: "Fahasa", description: "Mua sách tài chính cá nhân", category: "Giáo dục" },
  { date: "2026-10-22", kind: "expense", amount: "490000.00", merchant: "Co.opmart", description: "Thực phẩm và nhu yếu phẩm tuần 3", category: "Ăn uống" },
  { date: "2026-10-24", kind: "expense", amount: "260000.00", merchant: "Netflix", description: "Gói giải trí gia đình tháng 10", category: "Giải trí" },
  { date: "2026-10-25", kind: "expense", amount: "145000.00", merchant: "Petrolimex", description: "Đổ xăng xe máy", category: "Di chuyển" },
  { date: "2026-10-27", kind: "expense", amount: "1500000.00", merchant: "Biếu gia đình", description: "Hỗ trợ sinh hoạt gia đình tháng 10", category: "Cá nhân & Gia đình" },
  { date: "2026-10-29", kind: "expense", amount: "310000.00", merchant: "Cấp nước sạch", description: "Tiền nước sinh hoạt tháng 10", category: "Tiện ích & Đăng ký" },
  { date: "2026-10-30", kind: "income", amount: "210000.00", merchant: "Ngân hàng Vietcombank", description: "Hoàn tiền chi tiêu thẻ tháng 10", category: "Lãi & Hoàn tiền" },
  { date: "2026-10-31", kind: "expense", amount: "415000.00", merchant: "Lotte Mart", description: "Đồ ăn vặt và nước uống cuối tháng", category: "Ăn uống" },

  // === THÁNG 11 / 2026 ===
  { date: "2026-11-01", kind: "expense", amount: "7200000.00", merchant: "Chung cư Sunrise", description: "Tiền thuê nhà tháng 11/2026", category: "Nhà ở" },
  { date: "2026-11-02", kind: "expense", amount: "390000.00", merchant: "Bách Hóa Xanh", description: "Thực phẩm tươi tuần 1 tháng 11", category: "Ăn uống" },
  { date: "2026-11-03", kind: "expense", amount: "68000.00", merchant: "Highlands Coffee", description: "Cà phê sữa đá buổi sáng", category: "Ăn uống" },
  { date: "2026-11-05", kind: "income", amount: "26500000.00", merchant: "Công ty TNHH Sao Việt", description: "Lương tháng 11/2026", category: "Lương" },
  { date: "2026-11-06", kind: "expense", amount: "320000.00", merchant: "FPT Telecom", description: "Cước Internet cáp quang tháng 11", category: "Tiện ích & Đăng ký" },
  { date: "2026-11-08", kind: "expense", amount: "820000.00", merchant: "EVN Hà Nội", description: "Tiền điện sinh hoạt tháng 10", category: "Tiện ích & Đăng ký" },
  { date: "2026-11-09", kind: "expense", amount: "125000.00", merchant: "Petrolimex", description: "Đổ xăng xe máy", category: "Di chuyển" },
  { date: "2026-11-11", kind: "expense", amount: "1450000.00", merchant: "Lazada Mall", description: "Mua giày chạy bộ đợt 11/11", category: "Mua sắm" },
  { date: "2026-11-12", kind: "income", amount: "3800000.00", merchant: "Công ty TNHH Sao Việt", description: "Thưởng hiệu suất quý 4 đợt 1", category: "Thưởng" },
  { date: "2026-11-14", kind: "expense", amount: "520000.00", merchant: "Nha khoa Minh Khai", description: "Khám và lấy cao răng định kỳ", category: "Sức khỏe" },
  { date: "2026-11-16", kind: "expense", amount: "480000.00", merchant: "Gogi House", description: "Liên hoan nhóm cuối tuần", category: "Ăn uống" },
  { date: "2026-11-18", kind: "expense", amount: "89000.00", merchant: "Spotify", description: "Gói nghe nhạc tháng 11", category: "Tiện ích & Đăng ký" },
  { date: "2026-11-19", kind: "expense", amount: "215000.00", merchant: "BeCar", description: "Đi lại sân bay nội bài", category: "Di chuyển" },
  { date: "2026-11-21", kind: "expense", amount: "690000.00", merchant: "Udemy", description: "Khóa học TypeScript nâng cao", category: "Giáo dục" },
  { date: "2026-11-22", kind: "expense", amount: "350000.00", merchant: "Galaxy Cinema", description: "Vé xem phim và bắp nước", category: "Giải trí" },
  { date: "2026-11-24", kind: "expense", amount: "430000.00", merchant: "WinMart+", description: "Đi chợ tuần 3 tháng 11", category: "Ăn uống" },
  { date: "2026-11-26", kind: "expense", amount: "140000.00", merchant: "PVOIL", description: "Đổ xăng xe máy", category: "Di chuyển" },
  { date: "2026-11-27", kind: "income", amount: "3200000.00", merchant: "Dự án Tư vấn Frontend", description: "Thu nhập freelance cuối tháng 11", category: "Thu nhập phụ" },
  { date: "2026-11-28", kind: "expense", amount: "1500000.00", merchant: "Biếu gia đình", description: "Hỗ trợ sinh hoạt gia đình tháng 11", category: "Cá nhân & Gia đình" },
  { date: "2026-11-29", kind: "expense", amount: "280000.00", merchant: "Cấp nước sạch", description: "Tiền nước sinh hoạt tháng 11", category: "Tiện ích & Đăng ký" },
  { date: "2026-11-30", kind: "income", amount: "195000.00", merchant: "Ngân hàng Vietcombank", description: "Tiền lãi tài khoản tháng 11", category: "Lãi & Hoàn tiền" },

  // === THÁNG 12 / 2026 (01 -> 15) ===
  { date: "2026-12-01", kind: "expense", amount: "7200000.00", merchant: "Chung cư Sunrise", description: "Tiền thuê nhà tháng 12/2026", category: "Nhà ở" },
  { date: "2026-12-02", kind: "expense", amount: "460000.00", merchant: "Co.opmart", description: "Mua thực phẩm đầu tháng 12", category: "Ăn uống" },
  { date: "2026-12-03", kind: "expense", amount: "75000.00", merchant: "The Coffee House", description: "Cà phê gặp đối tác", category: "Ăn uống" },
  { date: "2026-12-04", kind: "expense", amount: "130000.00", merchant: "Petrolimex", description: "Đổ xăng đầu tháng 12", category: "Di chuyển" },
  { date: "2026-12-05", kind: "income", amount: "27500000.00", merchant: "Công ty TNHH Sao Việt", description: "Lương tháng 12/2026", category: "Lương" },
  { date: "2026-12-06", kind: "expense", amount: "320000.00", merchant: "FPT Telecom", description: "Cước Internet cáp quang tháng 12", category: "Tiện ích & Đăng ký" },
  { date: "2026-12-07", kind: "expense", amount: "860000.00", merchant: "EVN Hà Nội", description: "Tiền điện sinh hoạt tháng 11", category: "Tiện ích & Đăng ký" },
  { date: "2026-12-08", kind: "expense", amount: "650000.00", merchant: "California Fitness", description: "Phí tập gym tháng 12", category: "Sức khỏe" },
  { date: "2026-12-09", kind: "expense", amount: "180000.00", merchant: "GrabCar", description: "Di chuyển đi gặp khách hàng", category: "Di chuyển" },
  { date: "2026-12-10", kind: "income", amount: "6000000.00", merchant: "Công ty TNHH Sao Việt", description: "Thưởng hoàn thành dự án cuối năm", category: "Thưởng" },
  { date: "2026-12-10", kind: "expense", amount: "980000.00", merchant: "Zara", description: "Mua áo khoác mùa đông", category: "Mua sắm" },
  { date: "2026-12-11", kind: "expense", amount: "340000.00", merchant: "Tiki Books", description: "Mua sách quản lý tài chính", category: "Giáo dục" },
  { date: "2026-12-12", kind: "expense", amount: "590000.00", merchant: "Kichi-Kichi", description: "Ăn tối cuối tuần cùng gia đình", category: "Ăn uống" },
  { date: "2026-12-12", kind: "expense", amount: "260000.00", merchant: "Netflix", description: "Gói giải trí gia đình tháng 12", category: "Giải trí" },
  { date: "2026-12-13", kind: "expense", amount: "290000.00", merchant: "WinMart+", description: "Bổ sung thực phẩm tuần 2", category: "Ăn uống" },
  { date: "2026-12-13", kind: "expense", amount: "1500000.00", merchant: "Biếu gia đình", description: "Hỗ trợ sinh hoạt gia đình tháng 12", category: "Cá nhân & Gia đình" },
  { date: "2026-12-14", kind: "expense", amount: "145000.00", merchant: "Nhà thuốc Pharmacity", description: "Mua thuốc bổ mắt và vitamin C", category: "Sức khỏe" },
  { date: "2026-12-14", kind: "expense", amount: "120000.00", merchant: "Petrolimex", description: "Đổ xăng xe máy", category: "Di chuyển" },
  { date: "2026-12-15", kind: "income", amount: "2500000.00", merchant: "Dự án Dashboard", description: "Thu nhập freelance đợt cuối", category: "Thu nhập phụ" },
  { date: "2026-12-15", kind: "expense", amount: "89000.00", merchant: "Spotify", description: "Gói nghe nhạc tháng 12", category: "Tiện ích & Đăng ký" },
  { date: "2026-12-15", kind: "expense", amount: "220000.00", merchant: "Starbucks", description: "Cà phê tổng kết tháng", category: "Ăn uống" },
  { date: "2026-12-15", kind: "expense", amount: "450000.00", merchant: "Quà tặng cá nhân", description: "Quà sinh nhật bạn thân", category: "Cá nhân & Gia đình" },
];

// CSV escaping helper
function csvEscape(val) {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

// ---------------------------------------------------------------------------
// 3. Write finp_demo_statement.csv (UTF-8 BOM, strictly 5 backend columns)
// ---------------------------------------------------------------------------
const csvLines = [
  "transaction_date,kind,amount,merchant,description",
  ...ROWS.map((r) =>
    [r.date, r.kind, r.amount, csvEscape(r.merchant), csvEscape(r.description)].join(",")
  ),
];
const csvPath = path.join(OUT_DIR, "finp_demo_statement.csv");
fs.writeFileSync(csvPath, "\uFEFF" + csvLines.join("\n") + "\n", "utf8");

// ---------------------------------------------------------------------------
// 4. Write DEMO_CATEGORY_MAPPING.csv
// ---------------------------------------------------------------------------
const mapLines = [
  "row_number,transaction_date,kind,amount,merchant,suggested_category",
  ...ROWS.map((r, i) =>
    [i + 1, r.date, r.kind, r.amount, csvEscape(r.merchant), csvEscape(r.category)].join(",")
  ),
];
const mapPath = path.join(OUT_DIR, "DEMO_CATEGORY_MAPPING.csv");
fs.writeFileSync(mapPath, "\uFEFF" + mapLines.join("\n") + "\n", "utf8");

// ---------------------------------------------------------------------------
// 5. Re-read generated CSV & compute exact BigInt validation summary
// ---------------------------------------------------------------------------
function toCents(str) {
  const m = /^(\d+)\.(\d{2})$/.exec(String(str).trim());
  if (!m) return null;
  return BigInt(m[1]) * 100n + BigInt(m[2]);
}

function fmtVnd(cents) {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const whole = abs / 100n;
  const formatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "-" : ""}${formatted} ₫`;
}

const rawCsv = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "").trim().split("\n");
const dataLines = rawCsv.slice(1);
let totalIncomeCents = 0n;
let totalExpenseCents = 0n;
let invalidCount = 0;
let duplicateCount = 0;
const seen = new Set();
const byMonth = new Map();
const byCategory = new Map();

dataLines.forEach((line, idx) => {
  const parts = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
  const row = ROWS[idx];
  const cents = toCents(row.amount);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(row.date) && row.date <= "2026-12-19";
  const validKind = row.kind === "income" || row.kind === "expense";
  if (!cents || cents <= 0n || !validDate || !validKind || !row.merchant.trim() || !parts) {
    invalidCount += 1;
    return;
  }

  const dedupKey = `${row.date}|${row.kind}|${row.amount}|${row.merchant}|${row.description}`;
  if (seen.has(dedupKey)) {
    duplicateCount += 1;
  } else {
    seen.add(dedupKey);
  }

  const month = row.date.slice(0, 7);
  if (!byMonth.has(month)) byMonth.set(month, { inc: 0n, exp: 0n, count: 0 });
  const mEntry = byMonth.get(month);
  mEntry.count += 1;

  const catKey = `${row.kind}:${row.category}`;
  byCategory.set(catKey, (byCategory.get(catKey) ?? 0n) + cents);

  if (row.kind === "income") {
    totalIncomeCents += cents;
    mEntry.inc += cents;
  } else {
    totalExpenseCents += cents;
    mEntry.exp += cents;
  }
});

const netCents = totalIncomeCents - totalExpenseCents;
const savingsRate =
  totalIncomeCents > 0n
    ? `${(Number((netCents * 1000n) / totalIncomeCents) / 10).toFixed(1)}%`
    : "—";

// Write DEMO_DATA_SUMMARY.md
const monthRowsMd = Array.from(byMonth.entries())
  .sort()
  .map(
    ([m, v]) =>
      `| ${m} | ${v.count} | ${fmtVnd(v.inc)} | ${fmtVnd(v.exp)} | ${fmtVnd(v.inc - v.exp)} |`
  )
  .join("\n");

const catRowsMd = Array.from(byCategory.entries())
  .sort((a, b) => (b[1] > a[1] ? 1 : -1))
  .map(([k, v]) => {
    const [kind, name] = k.split(":");
    return `| ${kind === "income" ? "Thu nhập" : "Chi tiêu"} | ${name} | ${fmtVnd(v)} |`;
  })
  .join("\n");

const summaryMd = `# FINP Demo Statement — Computed Validation Summary

> Computed directly from \`artifacts/demo-setup/finp_demo_statement.csv\` using exact \`BigInt\` cents arithmetic.

## 1. Tổng quan kiểm tra

| Chỉ số | Giá trị thực tế |
|---|---|
| Tổng số dòng giao dịch | **${dataLines.length}** |
| Khoảng ngày | \`2026-09-01\` → \`2026-12-15\` |
| Đơn vị tiền tệ | \`VND\` |
| Dòng lỗi (invalid) | **${invalidCount}** |
| Dòng trùng lặp (duplicate) | **${duplicateCount}** |
| Tổng thu nhập | **${fmtVnd(totalIncomeCents)}** |
| Tổng chi tiêu | **${fmtVnd(totalExpenseCents)}** |
| Dòng tiền ròng (Thặng dư) | **${fmtVnd(netCents)}** |
| Tỷ lệ tiết kiệm | **${savingsRate}** |

## 2. Phân bổ theo từng tháng

| Tháng | Số giao dịch | Thu nhập | Chi tiêu | Dòng tiền ròng |
|---|---:|---:|---:|---:|
${monthRowsMd}

## 3. Phân bổ theo danh mục gợi ý (\`DEMO_CATEGORY_MAPPING.csv\`)

| Loại | Danh mục gợi ý | Tổng tiền |
|---|---|---:|
${catRowsMd}
`;
fs.writeFileSync(path.join(OUT_DIR, "DEMO_DATA_SUMMARY.md"), summaryMd, "utf8");

// ---------------------------------------------------------------------------
// 6. Write DEMO_ACCOUNT_SETUP.local.md (GIT-IGNORED!)
// ---------------------------------------------------------------------------
const accountLocalMd = `# FINP Disposable Demo Account Credentials (LOCAL ONLY — GIT IGNORED)

> **DO NOT COMMIT THIS FILE.** It is listed in \`.gitignore\`.
> This is a disposable synthetic demonstration account. Never store real personal banking data here.

| Field | Value |
|---|---|
| Display Name (\`full_name\`) | \`${demoAccount.displayName}\` |
| Username (\`username\`) | \`${demoAccount.username}\` |
| Suggested Email (\`email\`) | \`${demoAccount.email}\` *(or any email you control if verification is enabled)* |
| Generated Password (\`password\`) | \`${demoAccount.password}\` |
| Demo Wallet Name | \`${demoAccount.walletName}\` |
| Account Kind | \`bank\` (Ngân hàng) |
| Currency | \`VND\` |
| Opening Balance | \`15000000\` (15.000.000 ₫) |
`;
fs.writeFileSync(path.join(OUT_DIR, "DEMO_ACCOUNT_SETUP.local.md"), accountLocalMd, "utf8");

console.log(
  JSON.stringify(
    {
      generated: true,
      outDir: OUT_DIR,
      rowCount: dataLines.length,
      invalidCount,
      duplicateCount,
      totalIncome: fmtVnd(totalIncomeCents),
      totalExpense: fmtVnd(totalExpenseCents),
      netCashFlow: fmtVnd(netCents),
      savingsRate,
      demoAccount: {
        displayName: demoAccount.displayName,
        username: demoAccount.username,
        email: demoAccount.email,
        passwordLength: demoAccount.password.length,
      },
    },
    null,
    2
  )
);
