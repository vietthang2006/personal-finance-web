import { centsToDecimalString, decimalToCents } from "../../../shared/lib/decimalMath.js";

const RATE_SCALE = 100_000_000n;
const UNCATEGORIZED_KEY = "__uncategorized__";
const UNKNOWN_MERCHANT_KEY = "__unknown_merchant__";
const DIRECT_SUB_KEY = "__direct__";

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

/**
 * Convert BigInt cents from source currency to target currency using exact BigInt math.
 * Returns null if currencies differ and no valid rate is available.
 */
export function convertCentsWithRate(cents, fromCurrency, targetCurrency, rateMap) {
  if (cents === null || typeof cents !== "bigint") return null;
  if (!fromCurrency || fromCurrency === targetCurrency) return cents;
  const rateScaled = decimalToRateScaled(rateMap?.[fromCurrency]);
  if (rateScaled === null) return null;
  const isNeg = cents < 0n;
  const abs = isNeg ? -cents : cents;
  const converted = (abs * rateScaled + RATE_SCALE / 2n) / RATE_SCALE;
  return isNeg ? -converted : converted;
}

/**
 * Defensive exclusion rule for transfers, credit-card payments, hidden/invalid records.
 */
export function isExcludedTransaction(tx) {
  if (!tx || typeof tx !== "object") return true;
  if (tx.is_transfer === true || tx.is_hidden === true || tx.excluded === true) {
    return true;
  }
  const kind = String(tx.kind ?? "").toLowerCase();
  if (kind !== "income" && kind !== "expense") return true;

  const source = String(tx.source ?? "").toLowerCase();
  if (source === "transfer" || source === "card_payment" || source === "credit_card_payment") {
    return true;
  }
  return false;
}

/**
 * Compute 1-decimal percentage from BigInt cents safely (never NaN/Infinity).
 */
export function sharePercent(partCents, totalCents) {
  if (typeof partCents !== "bigint" || typeof totalCents !== "bigint" || totalCents <= 0n) {
    return 0;
  }
  if (partCents <= 0n) return 0;
  const scaled = (partCents * 1000n) / totalCents;
  return Math.min(100, Number(scaled) / 10);
}

function collapseTopN(groups, { topN, kind, groupBy, otherIdPrefix, otherLabel, totalCents }) {
  const sorted = [...groups].sort((a, b) => {
    if (b.cents !== a.cents) return b.cents > a.cents ? 1 : -1;
    return a.id.localeCompare(b.id);
  });

  if (!topN || topN <= 0 || sorted.length <= topN) {
    return sorted.map((g) => ({
      ...g,
      decimal: centsToDecimalString(g.cents),
      shareOfTotal: sharePercent(g.cents, totalCents),
      isOther: false,
    }));
  }

  const head = sorted.slice(0, topN);
  const tail = sorted.slice(topN);

  let otherCents = 0n;
  let otherTxCount = 0;
  const memberKeys = [];

  for (let i = 0; i < tail.length; i += 1) {
    otherCents += tail[i].cents;
    otherTxCount += tail[i].txCount;
    memberKeys.push(tail[i].rawKey);
  }

  const result = head.map((g) => ({
    ...g,
    decimal: centsToDecimalString(g.cents),
    shareOfTotal: sharePercent(g.cents, totalCents),
    isOther: false,
  }));

  if (otherCents > 0n) {
    const filterSpec = { kind, groupBy, isOther: true };
    if (groupBy === "account") {
      filterSpec.accountIds = memberKeys;
    } else if (groupBy === "merchant") {
      filterSpec.merchantKeys = memberKeys;
    } else {
      filterSpec.categoryIds = memberKeys;
    }

    result.push({
      id: `${otherIdPrefix}:__other__`,
      rawKey: "__other__",
      label: `${otherLabel} (${tail.length})`,
      cents: otherCents,
      decimal: centsToDecimalString(otherCents),
      txCount: otherTxCount,
      shareOfTotal: sharePercent(otherCents, totalCents),
      isOther: true,
      children: [],
      filterSpec,
    });
  }

  return result;
}

/**
 * Pure, decimal-safe cash flow aggregation pipeline for the Sankey diagram.
 * Never mutates input API objects.
 */
export function aggregateCashFlow({
  transactions = [],
  accountMap = {},
  categoryMap = {},
  subcategoryMap = {},
  currencyMode = "",
  baseCurrency = "VND",
  rateMap = {},
  groupBy = "category_sub", // "category" | "category_sub" | "account" | "merchant"
  topN = 8,
  lang = "vi",
  translateCategory = null,
} = {}) {
  const isEn = lang === "en";
  const resolvedBase = baseCurrency || "VND";
  const isConvertedMode = currencyMode === "ALL_CONVERTED";
  const targetCurrency = isConvertedMode ? resolvedBase : currencyMode || resolvedBase;

  const uncategorizedLabel = isEn ? "Uncategorized" : "Chưa phân loại";
  const unknownMerchantLabel = isEn ? "Unspecified merchant" : "Không rõ đối tác";
  const otherLabel = isEn ? "Other" : "Khác";
  const directSubLabel = isEn ? "General" : "Chung";

  let totalIncomeCents = 0n;
  let totalExpenseCents = 0n;
  let incomeTxCount = 0;
  let expenseTxCount = 0;
  let goalContributionCents = 0n;
  let goalContributionCount = 0;
  let excludedTransferCount = 0;
  let excludedForeignCount = 0;
  let otherCurrencyCount = 0;
  let usedLatestFxConversion = false;
  const missingRateSet = new Set();

  const incomeBuckets = new Map();
  const expenseBuckets = new Map();

  const resolveCategoryLabel = (catId) => {
    if (!catId || catId === UNCATEGORIZED_KEY) return uncategorizedLabel;
    const cat = categoryMap?.[catId] ?? categoryMap?.[String(catId)];
    if (!cat?.name) return uncategorizedLabel;
    return typeof translateCategory === "function"
      ? translateCategory(cat.name, cat.code, lang)
      : cat.name;
  };

  const resolveSubcategoryLabel = (subId) => {
    if (!subId) return directSubLabel;
    const sub = subcategoryMap?.[subId] ?? subcategoryMap?.[String(subId)];
    return sub?.name || (isEn ? `Subcategory #${subId}` : `Danh mục con #${subId}`);
  };

  const resolveGroupInfo = (tx, kind) => {
    if (groupBy === "account") {
      const accId = tx.account_id ? String(tx.account_id) : "__unknown_account__";
      const acc = accountMap?.[tx.account_id];
      return {
        rawKey: accId,
        id: `${kind}-acc:${accId}`,
        label: acc?.name || (isEn ? "Unknown wallet" : "Ví không xác định"),
        filterSpec: { kind, groupBy: "account", accountIds: [accId] },
      };
    }

    if (groupBy === "merchant") {
      const rawMerchant = String(tx.merchant ?? "").trim();
      const mKey = rawMerchant ? rawMerchant.toLowerCase() : UNKNOWN_MERCHANT_KEY;
      return {
        rawKey: mKey,
        id: `${kind}-mch:${mKey}`,
        label: rawMerchant || unknownMerchantLabel,
        filterSpec: { kind, groupBy: "merchant", merchantKeys: [mKey] },
      };
    }

    // "category" or "category_sub"
    const catKey =
      tx.category_id !== null && tx.category_id !== undefined
        ? String(tx.category_id)
        : UNCATEGORIZED_KEY;
    return {
      rawKey: catKey,
      id: `${kind}-cat:${catKey}`,
      label: resolveCategoryLabel(catKey),
      filterSpec: { kind, groupBy: "category", categoryIds: [catKey] },
    };
  };

  for (let i = 0; i < transactions.length; i += 1) {
    const tx = transactions[i];
    if (isExcludedTransaction(tx)) {
      if (tx && (tx.kind === "transfer" || tx.is_transfer === true || tx.source === "transfer" || tx.source === "card_payment")) {
        excludedTransferCount += 1;
      }
      continue;
    }

    const acc = accountMap?.[tx.account_id];
    const txCurrency = tx.currency_code || acc?.currency_code || resolvedBase;

    const rawCents = decimalToCents(tx.amount);
    if (rawCents === null || rawCents <= 0n) continue;

    let amountCents = rawCents;
    if (isConvertedMode) {
      if (txCurrency !== targetCurrency) {
        const converted = convertCentsWithRate(rawCents, txCurrency, targetCurrency, rateMap);
        if (converted === null) {
          excludedForeignCount += 1;
          missingRateSet.add(txCurrency);
          continue;
        }
        amountCents = converted;
        usedLatestFxConversion = true;
      }
    } else if (txCurrency !== targetCurrency) {
      otherCurrencyCount += 1;
      continue;
    }

    const kind = tx.kind;
    if (kind === "income") {
      totalIncomeCents += amountCents;
      incomeTxCount += 1;
    } else {
      totalExpenseCents += amountCents;
      expenseTxCount += 1;
      if (String(tx.source ?? "").toLowerCase() === "goal") {
        goalContributionCents += amountCents;
        goalContributionCount += 1;
      }
    }

    const targetMap = kind === "income" ? incomeBuckets : expenseBuckets;
    const info = resolveGroupInfo(tx, kind);

    if (!targetMap.has(info.id)) {
      targetMap.set(info.id, {
        id: info.id,
        rawKey: info.rawKey,
        label: info.label,
        cents: 0n,
        txCount: 0,
        filterSpec: info.filterSpec,
        subMap: new Map(),
      });
    }
    const bucket = targetMap.get(info.id);
    bucket.cents += amountCents;
    bucket.txCount += 1;

    // Track 2nd-level subcategories for expense when groupBy === "category_sub"
    if (kind === "expense" && groupBy === "category_sub") {
      const hasSub = tx.subcategory_id !== null && tx.subcategory_id !== undefined;
      const subKey = hasSub ? String(tx.subcategory_id) : DIRECT_SUB_KEY;
      const subId = `exp-sub:${info.rawKey}:${subKey}`;
      if (!bucket.subMap.has(subId)) {
        bucket.subMap.set(subId, {
          id: subId,
          rawKey: subKey,
          parentKey: info.rawKey,
          label: hasSub ? resolveSubcategoryLabel(subKey) : `${info.label} (${directSubLabel})`,
          hasRealSub: hasSub,
          cents: 0n,
          txCount: 0,
          filterSpec: {
            kind: "expense",
            groupBy: "subcategory",
            categoryId: info.rawKey,
            subcategoryIds: [subKey],
          },
        });
      }
      const subBucket = bucket.subMap.get(subId);
      subBucket.cents += amountCents;
      subBucket.txCount += 1;
    }
  }

  const incomeGroupsRaw = Array.from(incomeBuckets.values()).map((b) => ({
    id: b.id,
    rawKey: b.rawKey,
    label: b.label,
    cents: b.cents,
    txCount: b.txCount,
    filterSpec: b.filterSpec,
    children: [],
  }));

  const expenseGroupsRaw = Array.from(expenseBuckets.values()).map((b) => {
    const subs = Array.from(b.subMap.values());
    const hasAnyRealSub = subs.some((s) => s.hasRealSub);
    let children = [];
    if (groupBy === "category_sub" && hasAnyRealSub) {
      const sortedSubs = [...subs].sort((x, y) => {
        if (y.cents !== x.cents) return y.cents > x.cents ? 1 : -1;
        return x.id.localeCompare(y.id);
      });
      const subLimit = 5;
      if (sortedSubs.length <= subLimit) {
        children = sortedSubs.map((s) => ({
          ...s,
          decimal: centsToDecimalString(s.cents),
          shareOfParent: sharePercent(s.cents, b.cents),
          shareOfTotal: sharePercent(s.cents, totalExpenseCents),
          isOther: false,
        }));
      } else {
        const subHead = sortedSubs.slice(0, subLimit);
        const subTail = sortedSubs.slice(subLimit);
        let otherSubCents = 0n;
        let otherSubCount = 0;
        const tailSubKeys = [];
        for (let j = 0; j < subTail.length; j += 1) {
          otherSubCents += subTail[j].cents;
          otherSubCount += subTail[j].txCount;
          tailSubKeys.push(subTail[j].rawKey);
        }
        children = subHead.map((s) => ({
          ...s,
          decimal: centsToDecimalString(s.cents),
          shareOfParent: sharePercent(s.cents, b.cents),
          shareOfTotal: sharePercent(s.cents, totalExpenseCents),
          isOther: false,
        }));
        if (otherSubCents > 0n) {
          children.push({
            id: `exp-sub:${b.rawKey}:__other__`,
            rawKey: "__other__",
            parentKey: b.rawKey,
            label: `${otherLabel} (${subTail.length})`,
            hasRealSub: true,
            cents: otherSubCents,
            decimal: centsToDecimalString(otherSubCents),
            txCount: otherSubCount,
            shareOfParent: sharePercent(otherSubCents, b.cents),
            shareOfTotal: sharePercent(otherSubCents, totalExpenseCents),
            isOther: true,
            filterSpec: {
              kind: "expense",
              groupBy: "subcategory",
              categoryId: b.rawKey,
              subcategoryIds: tailSubKeys,
              isOther: true,
            },
          });
        }
      }
    }

    return {
      id: b.id,
      rawKey: b.rawKey,
      label: b.label,
      cents: b.cents,
      txCount: b.txCount,
      filterSpec: b.filterSpec,
      children,
    };
  });

  const incomeGroups = collapseTopN(incomeGroupsRaw, {
    topN,
    kind: "income",
    groupBy: groupBy === "category_sub" ? "category" : groupBy,
    otherIdPrefix: "inc-grp",
    otherLabel,
    totalCents: totalIncomeCents,
  });

  const expenseGroups = collapseTopN(expenseGroupsRaw, {
    topN,
    kind: "expense",
    groupBy: groupBy === "category_sub" ? "category" : groupBy,
    otherIdPrefix: "exp-grp",
    otherLabel,
    totalCents: totalExpenseCents,
  });

  const hasSubcategories =
    groupBy === "category_sub" && expenseGroups.some((g) => g.children && g.children.length > 0);

  const netCents = totalIncomeCents - totalExpenseCents;
  const surplusCents = netCents > 0n ? netCents : 0n;
  const deficitCents = netCents < 0n ? -netCents : 0n;

  let mode;
  if (totalIncomeCents === 0n && totalExpenseCents === 0n) {
    mode = "empty";
  } else if (totalIncomeCents > 0n && totalExpenseCents === 0n) {
    mode = "income_only";
  } else if (totalIncomeCents === 0n && totalExpenseCents > 0n) {
    mode = "expense_only";
  } else if (totalIncomeCents >= totalExpenseCents) {
    mode = "surplus";
  } else {
    mode = "deficit";
  }

  const savingsRate =
    totalIncomeCents > 0n
      ? Number((netCents * 1000n) / totalIncomeCents) / 10
      : null;

  return {
    displayCurrency: targetCurrency,
    isConvertedMode,
    groupBy,
    mode,
    totalIncomeCents,
    totalIncomeDecimal: centsToDecimalString(totalIncomeCents),
    incomeTxCount,
    totalExpenseCents,
    totalExpenseDecimal: centsToDecimalString(totalExpenseCents),
    expenseTxCount,
    netCents,
    netDecimal: centsToDecimalString(netCents),
    surplusCents,
    surplusDecimal: centsToDecimalString(surplusCents),
    deficitCents,
    deficitDecimal: centsToDecimalString(deficitCents),
    savingsRate,
    incomeGroups,
    expenseGroups,
    hasSubcategories,
    goalContributionCents,
    goalContributionDecimal: centsToDecimalString(goalContributionCents),
    goalContributionCount,
    excludedTransferCount,
    excludedForeignCount,
    otherCurrencyCount,
    missingRateCurrencies: Array.from(missingRateSet).sort(),
    usedLatestFxConversion,
  };
}

/**
 * Pure filter predicate matching a transaction against a selected Sankey node's filterSpec.
 * Uses stable IDs (category_id, subcategory_id, account_id, merchant key), never display labels.
 */
export function matchesSankeyNodeFilter(tx, filterSpec) {
  if (!tx || !filterSpec) return true;

  if (filterSpec.kind && tx.kind !== filterSpec.kind) {
    return false;
  }

  if (filterSpec.groupBy === "account" && Array.isArray(filterSpec.accountIds)) {
    const accKey = tx.account_id ? String(tx.account_id) : "__unknown_account__";
    return filterSpec.accountIds.includes(accKey);
  }

  if (filterSpec.groupBy === "merchant" && Array.isArray(filterSpec.merchantKeys)) {
    const mKey = String(tx.merchant ?? "").trim().toLowerCase() || UNKNOWN_MERCHANT_KEY;
    return filterSpec.merchantKeys.includes(mKey);
  }

  if (filterSpec.groupBy === "subcategory") {
    const txCatKey =
      tx.category_id !== null && tx.category_id !== undefined
        ? String(tx.category_id)
        : UNCATEGORIZED_KEY;
    if (txCatKey !== filterSpec.categoryId) return false;

    const txSubKey =
      tx.subcategory_id !== null && tx.subcategory_id !== undefined
        ? String(tx.subcategory_id)
        : DIRECT_SUB_KEY;
    return Array.isArray(filterSpec.subcategoryIds) && filterSpec.subcategoryIds.includes(txSubKey);
  }

  if (filterSpec.groupBy === "category" && Array.isArray(filterSpec.categoryIds)) {
    const txCatKey =
      tx.category_id !== null && tx.category_id !== undefined
        ? String(tx.category_id)
        : UNCATEGORIZED_KEY;
    return filterSpec.categoryIds.includes(txCatKey);
  }

  return true;
}
