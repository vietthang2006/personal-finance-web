import { translateCategoryName } from "@/shared/lib/categoryLabels";
import { centsToDecimalString, decimalToCents } from "@/shared/lib/decimalMath";
import { toISODate } from "@/shared/lib/formatDate";

const RATE_SCALE = 100_000_000n;

function decimalToRateScaled(value) {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value).trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return null;
  const whole = BigInt(match[1]);
  const fracRaw = (match[2] ?? "").padEnd(8, "0").slice(0, 8);
  const scaled = whole * RATE_SCALE + BigInt(fracRaw);
  return scaled > 0n ? scaled : null;
}

export function convertCentsToBase(cents, fromCurrency, baseCurrency, rateMap) {
  if (cents === null) return null;
  if (!fromCurrency || fromCurrency === baseCurrency) return cents;
  const rateRaw = rateMap?.[fromCurrency];
  const rateScaled = decimalToRateScaled(rateRaw);
  if (rateScaled === null) return null;
  const isNeg = cents < 0n;
  const abs = isNeg ? -cents : cents;
  const converted = (abs * rateScaled + RATE_SCALE / 2n) / RATE_SCALE;
  return isNeg ? -converted : converted;
}

export function getPresetDateRange(preset) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = toISODate(now);

  if (preset === "this_month") {
    return { from_date: toISODate(new Date(y, m, 1)), to_date: today };
  }
  if (preset === "last_month") {
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0);
    return { from_date: toISODate(start), to_date: toISODate(end) };
  }
  if (preset === "last_90d") {
    const start = new Date(now.getTime() - 89 * 86400000);
    return { from_date: toISODate(start), to_date: today };
  }
  if (preset === "ytd") {
    return { from_date: toISODate(new Date(y, 0, 1)), to_date: today };
  }
  if (preset === "last_12m") {
    const start = new Date(y - 1, m + 1, 1);
    return { from_date: toISODate(start), to_date: today };
  }
  return { from_date: toISODate(new Date(y, m, 1)), to_date: today };
}

export function computePreviousRange(fromDate, toDate) {
  if (!fromDate || !toDate) return null;
  const start = new Date(`${fromDate}T00:00:00`);
  const end = new Date(`${toDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return null;
  }
  const spanDays = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  const prevEnd = new Date(start.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 86400000);
  return {
    from_date: toISODate(prevStart),
    to_date: toISODate(prevEnd),
  };
}

export function getBucketMeta(dateStr, granularity, isEn) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr ?? ""));
  if (!m) {
    return { key: "unknown", label: "—", fullLabel: "—" };
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);

  if (granularity === "day") {
    const dd = String(day).padStart(2, "0");
    const mm = String(month).padStart(2, "0");
    return {
      key: `${year}-${mm}-${dd}`,
      label: `${dd}/${mm}`,
      fullLabel: `${dd}/${mm}/${year}`,
    };
  }

  if (granularity === "week") {
    const d = new Date(year, month - 1, day);
    const dayOfWeek = (d.getDay() + 6) % 7; // Monday = 0
    const monday = new Date(year, month - 1, day - dayOfWeek);
    const key = toISODate(monday);
    const dd = String(monday.getDate()).padStart(2, "0");
    const mm = String(monday.getMonth() + 1).padStart(2, "0");
    return {
      key,
      label: `${dd}/${mm}`,
      fullLabel: isEn ? `Week of ${dd}/${mm}/${monday.getFullYear()}` : `Tuần ${dd}/${mm}/${monday.getFullYear()}`,
    };
  }

  if (granularity === "quarter") {
    const q = Math.floor((month - 1) / 3) + 1;
    return {
      key: `${year}-Q${q}`,
      label: `Q${q}/${String(year).slice(-2)}`,
      fullLabel: isEn ? `Q${q} ${year}` : `Quý ${q}/${year}`,
    };
  }

  // Default: month
  const mm = String(month).padStart(2, "0");
  return {
    key: `${year}-${mm}`,
    label: `${mm}/${String(year).slice(-2)}`,
    fullLabel: isEn ? `${mm}/${year}` : `Tháng ${mm}/${year}`,
  };
}

function centsToNumber(cents) {
  return Number(cents) / 100;
}

function pctOfTotal(partCents, totalCents) {
  if (totalCents <= 0n || partCents <= 0n) return 0;
  return Number((partCents * 1000n) / totalCents) / 10;
}

function buildRankedList(map, totalCents, limit = 12) {
  const arr = Array.from(map.values()).sort((a, b) =>
    b.cents > a.cents ? 1 : b.cents < a.cents ? -1 : 0
  );
  return arr.slice(0, limit).map((item) => ({
    id: item.id,
    label: item.label,
    count: item.count,
    amountDecimal: centsToDecimalString(item.cents),
    amountValue: centsToNumber(item.cents),
    percent: pctOfTotal(item.cents, totalCents),
  }));
}

/**
 * Pure decimal-safe BigInt aggregation engine for FINP Reports.
 * Never mixes currencies; tracks any unconverted foreign-currency transactions transparently.
 */
export function aggregateReportData({
  transactions = [],
  accountMap = {},
  categoryMap = {},
  baseCurrency = "VND",
  rateMap = {},
  granularity = "month",
  lang = "vi",
}) {
  const isEn = lang === "en";
  let incomeCents = 0n;
  let expenseCents = 0n;
  let includedCount = 0;
  let excludedForeignCount = 0;
  const missingCurrencies = new Set();

  const bucketMap = new Map();
  const expenseCatMap = new Map();
  const expenseMerchantMap = new Map();
  const incomeCatMap = new Map();
  const incomeSourceMap = new Map();

  for (let i = 0; i < transactions.length; i += 1) {
    const tx = transactions[i];
    const acc = accountMap[tx.account_id];
    const txCurrency = acc?.currency_code || baseCurrency;
    const rawCents = decimalToCents(tx.amount);
    if (rawCents === null) continue;
    const absCents = rawCents < 0n ? -rawCents : rawCents;

    const baseCents = convertCentsToBase(absCents, txCurrency, baseCurrency, rateMap);
    if (baseCents === null) {
      excludedForeignCount += 1;
      missingCurrencies.add(txCurrency);
      continue;
    }

    includedCount += 1;
    const isIncome = tx.kind === "income";
    const isExpense = tx.kind === "expense";

    const bMeta = getBucketMeta(tx.transaction_date, granularity, isEn);
    let bucket = bucketMap.get(bMeta.key);
    if (!bucket) {
      bucket = {
        key: bMeta.key,
        label: bMeta.label,
        fullLabel: bMeta.fullLabel,
        incomeCents: 0n,
        expenseCents: 0n,
        count: 0,
      };
      bucketMap.set(bMeta.key, bucket);
    }
    bucket.count += 1;

    const cat = tx.category_id ? categoryMap[tx.category_id] : null;
    const catId = tx.category_id ? String(tx.category_id) : "__uncategorized__";
    const catLabel = cat?.name
      ? translateCategoryName(cat.name, cat.code, lang)
      : tx.source === "goal"
        ? isEn
          ? "Goal contribution"
          : "Trích quỹ mục tiêu"
        : isEn
          ? "Uncategorized"
          : "Chưa phân loại";

    const merchantRaw = tx.merchant?.trim() || "";
    const merchantKey = merchantRaw ? merchantRaw.toLowerCase() : null;

    if (isIncome) {
      incomeCents += baseCents;
      bucket.incomeCents += baseCents;

      const cEntry = incomeCatMap.get(catId) ?? { id: catId, label: catLabel, cents: 0n, count: 0 };
      cEntry.cents += baseCents;
      cEntry.count += 1;
      incomeCatMap.set(catId, cEntry);

      if (merchantKey) {
        const mEntry = incomeSourceMap.get(merchantKey) ?? {
          id: merchantKey,
          label: merchantRaw,
          cents: 0n,
          count: 0,
        };
        mEntry.cents += baseCents;
        mEntry.count += 1;
        incomeSourceMap.set(merchantKey, mEntry);
      }
    } else if (isExpense) {
      expenseCents += baseCents;
      bucket.expenseCents += baseCents;

      const cEntry = expenseCatMap.get(catId) ?? { id: catId, label: catLabel, cents: 0n, count: 0 };
      cEntry.cents += baseCents;
      cEntry.count += 1;
      expenseCatMap.set(catId, cEntry);

      if (merchantKey) {
        const mEntry = expenseMerchantMap.get(merchantKey) ?? {
          id: merchantKey,
          label: merchantRaw,
          cents: 0n,
          count: 0,
        };
        mEntry.cents += baseCents;
        mEntry.count += 1;
        expenseMerchantMap.set(merchantKey, mEntry);
      }
    }
  }

  const netCents = incomeCents - expenseCents;
  const savingsRatePercent =
    incomeCents > 0n
      ? Number((netCents * 1000n) / incomeCents) / 10
      : null;

  const periods = Array.from(bucketMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((b) => {
      const bNet = b.incomeCents - b.expenseCents;
      return {
        key: b.key,
        label: b.label,
        fullLabel: b.fullLabel,
        count: b.count,
        incomeDecimal: centsToDecimalString(b.incomeCents),
        expenseDecimal: centsToDecimalString(b.expenseCents),
        netDecimal: centsToDecimalString(bNet),
        incomeValue: centsToNumber(b.incomeCents),
        expenseValue: centsToNumber(b.expenseCents),
        netValue: centsToNumber(bNet),
      };
    });

  return {
    incomeCents,
    expenseCents,
    netCents,
    incomeDecimal: centsToDecimalString(incomeCents),
    expenseDecimal: centsToDecimalString(expenseCents),
    netDecimal: centsToDecimalString(netCents),
    savingsRatePercent,
    includedCount,
    excludedForeignCount,
    missingCurrencies: Array.from(missingCurrencies),
    periods,
    expenseCategories: buildRankedList(expenseCatMap, expenseCents, 12),
    expenseMerchants: buildRankedList(expenseMerchantMap, expenseCents, 8),
    incomeCategories: buildRankedList(incomeCatMap, incomeCents, 10),
    incomeSources: buildRankedList(incomeSourceMap, incomeCents, 8),
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  // Prevent CSV formula injection
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportReportCsv({
  transactions = [],
  accountMap = {},
  categoryMap = {},
  fromDate = "",
  toDate = "",
  isTruncated = false,
  lang = "vi",
}) {
  const header = [
    "transaction_date",
    "kind",
    "amount",
    "currency",
    "account",
    "category",
    "merchant",
    "description",
    "source",
  ];

  const rows = transactions.map((tx) => {
    const acc = accountMap[tx.account_id];
    const cat = tx.category_id ? categoryMap[tx.category_id] : null;
    return [
      tx.transaction_date,
      tx.kind,
      tx.amount,
      acc?.currency_code ?? "VND",
      acc?.name ?? tx.account_id,
      cat?.name ? translateCategoryName(cat.name, cat.code, lang) : "",
      tx.merchant ?? "",
      tx.description ?? "",
      tx.source ?? "",
    ].map(escapeCsvCell);
  });

  const csvContent = `\uFEFF${[header.join(","), ...rows.map((r) => r.join(","))].join("\n")}`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const suffix = isTruncated ? `-partial-${transactions.length}` : "";
  const filename = `finp-report-${fromDate || "start"}-to-${toDate || "end"}${suffix}.csv`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
