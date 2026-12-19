import { sharePercent } from "./aggregateCashFlow.js";

// Deterministic FINP design-token chart palette (no random colors across renders)
const INCOME_PALETTE = [
  "var(--color-brand)",
  "var(--color-income)",
  "var(--chart-6)",
  "var(--chart-2)",
  "var(--chart-4)",
  "var(--chart-7)",
];

const EXPENSE_PALETTE = [
  "var(--chart-5)",
  "var(--chart-3)",
  "var(--chart-2)",
  "var(--chart-4)",
  "var(--chart-6)",
  "var(--chart-1)",
  "var(--chart-7)",
];

function stableHashIndex(key, length) {
  const str = String(key ?? "");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash % length;
}

function centsToSafeNumber(cents) {
  if (typeof cents !== "bigint" || cents <= 0n) return 0;
  const n = Number(cents);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function pickPaletteColor(palette, rawKey, index, isOther) {
  if (isOther) return "var(--chart-7)";
  if (index < palette.length) return palette[index];
  return palette[stableHashIndex(rawKey, palette.length)];
}

function buildExpenseBranch(
  aggregated,
  { startCol, lang, rootColor = "var(--color-expense)" }
) {
  const isEn = lang === "en";
  const nodes = [];
  const links = [];

  const totalExpenseNode = {
    id: "node:total-expense",
    column: startCol,
    label: isEn ? "Total Expenses" : "Tổng chi tiêu",
    cents: aggregated.totalExpenseCents,
    decimal: aggregated.totalExpenseDecimal,
    value: centsToSafeNumber(aggregated.totalExpenseCents),
    txCount: aggregated.expenseTxCount,
    shareOfParent:
      aggregated.mode === "surplus"
        ? sharePercent(aggregated.totalExpenseCents, aggregated.totalIncomeCents)
        : 100,
    color: rootColor,
    kind: "expense",
    filterSpec: { kind: "expense" },
  };
  nodes.push(totalExpenseNode);

  const grpCol = startCol + 1;
  const subCol = startCol + 2;

  aggregated.expenseGroups.forEach((grp, idx) => {
    const val = centsToSafeNumber(grp.cents);
    if (val <= 0) return;

    const grpColor = pickPaletteColor(EXPENSE_PALETTE, grp.rawKey, idx, grp.isOther);
    nodes.push({
      id: grp.id,
      column: grpCol,
      label: grp.label,
      cents: grp.cents,
      decimal: grp.decimal,
      value: val,
      txCount: grp.txCount,
      shareOfParent: grp.shareOfTotal,
      color: grpColor,
      kind: "expense",
      filterSpec: grp.filterSpec,
    });

    links.push({
      id: `link:${totalExpenseNode.id}->${grp.id}`,
      source: totalExpenseNode.id,
      target: grp.id,
      cents: grp.cents,
      decimal: grp.decimal,
      value: val,
      shareOfSource: sharePercent(grp.cents, aggregated.totalExpenseCents),
      color: grpColor,
      sourceLabel: totalExpenseNode.label,
      targetLabel: grp.label,
    });

    if (aggregated.hasSubcategories && Array.isArray(grp.children) && grp.children.length > 0) {
      grp.children.forEach((sub) => {
        const subVal = centsToSafeNumber(sub.cents);
        if (subVal <= 0) return;
        nodes.push({
          id: sub.id,
          column: subCol,
          label: sub.label,
          cents: sub.cents,
          decimal: sub.decimal,
          value: subVal,
          txCount: sub.txCount,
          shareOfParent: sub.shareOfParent,
          color: sub.isOther ? "var(--chart-7)" : grpColor,
          kind: "expense",
          filterSpec: sub.filterSpec,
        });

        links.push({
          id: `link:${grp.id}->${sub.id}`,
          source: grp.id,
          target: sub.id,
          cents: sub.cents,
          decimal: sub.decimal,
          value: subVal,
          shareOfSource: sub.shareOfParent,
          color: sub.isOther ? "var(--chart-7)" : grpColor,
          sourceLabel: grp.label,
          targetLabel: sub.label,
        });
      });
    }
  });

  const columnCount = aggregated.hasSubcategories ? startCol + 3 : startCol + 2;
  return { nodes, links, columnCount };
}

function buildIncomeBranch(aggregated, { lang }) {
  const isEn = lang === "en";
  const nodes = [];
  const links = [];

  const totalIncomeNode = {
    id: "node:total-income",
    column: 1,
    label: isEn ? "Total Income" : "Tổng thu nhập",
    cents: aggregated.totalIncomeCents,
    decimal: aggregated.totalIncomeDecimal,
    value: centsToSafeNumber(aggregated.totalIncomeCents),
    txCount: aggregated.incomeTxCount,
    shareOfParent: 100,
    color: "var(--color-brand)",
    kind: "income",
    filterSpec: { kind: "income" },
  };

  aggregated.incomeGroups.forEach((grp, idx) => {
    const val = centsToSafeNumber(grp.cents);
    if (val <= 0) return;

    const grpColor = pickPaletteColor(INCOME_PALETTE, grp.rawKey, idx, grp.isOther);
    nodes.push({
      id: grp.id,
      column: 0,
      label: grp.label,
      cents: grp.cents,
      decimal: grp.decimal,
      value: val,
      txCount: grp.txCount,
      shareOfParent: grp.shareOfTotal,
      color: grpColor,
      kind: "income",
      filterSpec: grp.filterSpec,
    });

    links.push({
      id: `link:${grp.id}->${totalIncomeNode.id}`,
      source: grp.id,
      target: totalIncomeNode.id,
      cents: grp.cents,
      decimal: grp.decimal,
      value: val,
      shareOfSource: 100,
      shareOfTarget: grp.shareOfTotal,
      color: grpColor,
      sourceLabel: grp.label,
      targetLabel: totalIncomeNode.label,
    });
  });

  nodes.push(totalIncomeNode);
  return { nodes, links, totalIncomeNode };
}

/**
 * Build deterministic, acyclic Sankey graph(s) from aggregated Cash Flow data.
 *
 * Semantics:
 * - surplus (income >= expense > 0):
 *     Income Sources → Total Income → [Surplus + Total Expenses] → Expense Categories (→ Subcategories)
 * - income_only (income > 0, expense == 0):
 *     Income Sources → Total Income → Surplus (100%)
 * - expense_only (expense > 0, income == 0):
 *     Total Expenses → Expense Categories (→ Subcategories)
 * - deficit (expense > income > 0):
 *     Two independent synchronized graphs (incomeGraph + expenseGraph) with NO fake funding link.
 */
export function buildCashFlowGraph(aggregated, { lang = "vi" } = {}) {
  const isEn = lang === "en";

  if (!aggregated || aggregated.mode === "empty") {
    return {
      layoutType: "empty",
      currency: aggregated?.displayCurrency || "VND",
      primaryGraph: { nodes: [], links: [], columnCount: 0 },
      secondaryGraph: null,
    };
  }

  // Case 1: Income only
  if (aggregated.mode === "income_only") {
    const { nodes, links, totalIncomeNode } = buildIncomeBranch(aggregated, { lang });
    const surplusNode = {
      id: "node:surplus",
      column: 2,
      label: isEn ? "Net Surplus" : "Thặng dư",
      cents: aggregated.surplusCents,
      decimal: aggregated.surplusDecimal,
      value: centsToSafeNumber(aggregated.surplusCents),
      txCount: aggregated.incomeTxCount,
      shareOfParent: 100,
      color: "var(--color-income)",
      kind: "surplus",
      filterSpec: { kind: "income" },
    };
    nodes.push(surplusNode);
    links.push({
      id: `link:${totalIncomeNode.id}->${surplusNode.id}`,
      source: totalIncomeNode.id,
      target: surplusNode.id,
      cents: aggregated.surplusCents,
      decimal: aggregated.surplusDecimal,
      value: surplusNode.value,
      shareOfSource: 100,
      color: "var(--color-income)",
      sourceLabel: totalIncomeNode.label,
      targetLabel: surplusNode.label,
    });

    return {
      layoutType: "unified",
      currency: aggregated.displayCurrency,
      primaryGraph: { nodes, links, columnCount: 3 },
      secondaryGraph: null,
    };
  }

  // Case 2: Expense only
  if (aggregated.mode === "expense_only") {
    const expBranch = buildExpenseBranch(aggregated, { startCol: 0, lang });
    return {
      layoutType: "expense_only",
      currency: aggregated.displayCurrency,
      primaryGraph: expBranch,
      secondaryGraph: null,
    };
  }

  // Case 3: Balanced / Surplus (income >= expense > 0)
  if (aggregated.mode === "surplus") {
    const { nodes: incNodes, links: incLinks, totalIncomeNode } = buildIncomeBranch(
      aggregated,
      { lang }
    );
    const nodes = [...incNodes];
    const links = [...incLinks];

    if (aggregated.surplusCents > 0n) {
      const surplusVal = centsToSafeNumber(aggregated.surplusCents);
      const surplusShare = sharePercent(
        aggregated.surplusCents,
        aggregated.totalIncomeCents
      );
      const surplusNode = {
        id: "node:surplus",
        column: 2,
        label: isEn ? "Surplus" : "Thặng dư",
        cents: aggregated.surplusCents,
        decimal: aggregated.surplusDecimal,
        value: surplusVal,
        txCount: aggregated.incomeTxCount + aggregated.expenseTxCount,
        shareOfParent: surplusShare,
        color: "var(--color-income)",
        kind: "surplus",
        filterSpec: null,
      };
      nodes.push(surplusNode);
      links.push({
        id: `link:${totalIncomeNode.id}->${surplusNode.id}`,
        source: totalIncomeNode.id,
        target: surplusNode.id,
        cents: aggregated.surplusCents,
        decimal: aggregated.surplusDecimal,
        value: surplusVal,
        shareOfSource: surplusShare,
        color: "var(--color-income)",
        sourceLabel: totalIncomeNode.label,
        targetLabel: surplusNode.label,
      });
    }

    const expBranch = buildExpenseBranch(aggregated, { startCol: 2, lang });
    const expShare = sharePercent(
      aggregated.totalExpenseCents,
      aggregated.totalIncomeCents
    );

    links.push({
      id: `link:${totalIncomeNode.id}->node:total-expense`,
      source: totalIncomeNode.id,
      target: "node:total-expense",
      cents: aggregated.totalExpenseCents,
      decimal: aggregated.totalExpenseDecimal,
      value: centsToSafeNumber(aggregated.totalExpenseCents),
      shareOfSource: expShare,
      color: "var(--color-expense)",
      sourceLabel: totalIncomeNode.label,
      targetLabel: isEn ? "Total Expenses" : "Tổng chi tiêu",
    });

    nodes.push(...expBranch.nodes);
    links.push(...expBranch.links);

    return {
      layoutType: "unified",
      currency: aggregated.displayCurrency,
      primaryGraph: {
        nodes,
        links,
        columnCount: expBranch.columnCount,
      },
      secondaryGraph: null,
    };
  }

  // Case 4: Deficit (expense > income > 0)
  // Render two independent, truthful flows — NEVER connect total-income -> total-expense
  const { nodes: incNodes, links: incLinks } = buildIncomeBranch(aggregated, { lang });
  const expBranch = buildExpenseBranch(aggregated, { startCol: 0, lang });

  return {
    layoutType: "split_deficit",
    currency: aggregated.displayCurrency,
    primaryGraph: {
      nodes: incNodes,
      links: incLinks,
      columnCount: 2,
    },
    secondaryGraph: expBranch,
  };
}
