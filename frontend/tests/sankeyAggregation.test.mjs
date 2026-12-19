import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aggregateCashFlow,
  matchesSankeyNodeFilter,
} from "../src/features/reports/lib/aggregateCashFlow.js";
import { buildCashFlowGraph } from "../src/features/reports/lib/buildCashFlowGraph.js";

const ACCOUNTS = {
  "acc-vnd": { id: "acc-vnd", name: "Ví VND", currency_code: "VND" },
  "acc-usd": { id: "acc-usd", name: "Ví USD", currency_code: "USD" },
  "acc-gbp": { id: "acc-gbp", name: "Ví GBP", currency_code: "GBP" },
};

const CATEGORIES = {
  1: { id: 1, name: "Lương", code: "SALARY", kind: "income" },
  2: { id: 2, name: "Thưởng", code: "BONUS", kind: "income" },
  10: { id: 10, name: "Ăn uống", code: "FOOD", kind: "expense" },
  11: { id: 11, name: "Nhà ở", code: "HOUSING", kind: "expense" },
  12: { id: 12, name: "Di chuyển", code: "TRANSPORT", kind: "expense" },
  13: { id: 13, name: "Tiết kiệm", code: "SAVING", kind: "expense" },
};

const SUBCATEGORIES = {
  101: { id: 101, category_id: 10, name: "Đi chợ" },
  102: { id: 102, category_id: 10, name: "Nhà hàng" },
};

describe("Cash Flow Sankey Aggregation & Graph Pipeline", () => {
  it("handles empty period cleanly", () => {
    const agg = aggregateCashFlow({
      transactions: [],
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
    });
    assert.equal(agg.mode, "empty");
    assert.equal(agg.totalIncomeDecimal, "0.00");
    assert.equal(agg.totalExpenseDecimal, "0.00");

    const graph = buildCashFlowGraph(agg);
    assert.equal(graph.layoutType, "empty");
    assert.equal(graph.primaryGraph.nodes.length, 0);
    assert.equal(graph.primaryGraph.links.length, 0);
  });

  it("handles income-only period", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "income", category_id: 1, amount: "20000000.00" },
      { id: "t2", account_id: "acc-vnd", kind: "income", category_id: 2, amount: "5000000.00" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
    });
    assert.equal(agg.mode, "income_only");
    assert.equal(agg.totalIncomeDecimal, "25000000.00");
    assert.equal(agg.surplusDecimal, "25000000.00");
    assert.equal(agg.savingsRate, 100);

    const graph = buildCashFlowGraph(agg);
    assert.equal(graph.layoutType, "unified");
    assert.ok(graph.primaryGraph.nodes.some((n) => n.id === "node:surplus"));
    assert.ok(graph.primaryGraph.links.every((l) => l.value > 0));
  });

  it("handles expense-only period without fabricating income", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "expense", category_id: 10, amount: "1200000.00" },
      { id: "t2", account_id: "acc-vnd", kind: "expense", category_id: 11, amount: "4500000.00" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
    });
    assert.equal(agg.mode, "expense_only");
    assert.equal(agg.totalExpenseDecimal, "5700000.00");
    assert.equal(agg.savingsRate, null);

    const graph = buildCashFlowGraph(agg);
    assert.equal(graph.layoutType, "expense_only");
    assert.equal(graph.primaryGraph.nodes.some((n) => n.id === "node:total-income"), false);
    assert.equal(graph.primaryGraph.nodes.some((n) => n.id === "node:surplus"), false);
  });

  it("handles surplus with exact BigInt decimal precision (no floating-point drift)", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "income", category_id: 1, amount: "100.10" },
      { id: "t2", account_id: "acc-vnd", kind: "income", category_id: 2, amount: "200.20" },
      { id: "t3", account_id: "acc-vnd", kind: "expense", category_id: 10, amount: "50.15" },
      { id: "t4", account_id: "acc-vnd", kind: "expense", category_id: 11, amount: "50.15" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
    });
    assert.equal(agg.mode, "surplus");
    assert.equal(agg.totalIncomeDecimal, "300.30");
    assert.equal(agg.totalExpenseDecimal, "100.30");
    assert.equal(agg.surplusDecimal, "200.00");

    const graph = buildCashFlowGraph(agg);
    assert.equal(graph.layoutType, "unified");
    assert.ok(
      graph.primaryGraph.links.some(
        (l) => l.source === "node:total-income" && l.target === "node:surplus" && l.decimal === "200.00"
      )
    );
    assert.ok(
      graph.primaryGraph.links.some(
        (l) => l.source === "node:total-income" && l.target === "node:total-expense" && l.decimal === "100.30"
      )
    );
  });

  it("handles deficit by splitting income and expense graphs without fake funding links", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "income", category_id: 1, amount: "10000000.00" },
      { id: "t2", account_id: "acc-vnd", kind: "expense", category_id: 11, amount: "12000000.00" },
      { id: "t3", account_id: "acc-vnd", kind: "expense", category_id: 10, amount: "3000000.00" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
    });
    assert.equal(agg.mode, "deficit");
    assert.equal(agg.deficitDecimal, "5000000.00");
    assert.equal(agg.surplusDecimal, "0.00");

    const graph = buildCashFlowGraph(agg);
    assert.equal(graph.layoutType, "split_deficit");
    assert.ok(graph.secondaryGraph);
    // Must NEVER link total-income -> total-expense in deficit mode
    const allLinks = [...graph.primaryGraph.links, ...graph.secondaryGraph.links];
    assert.equal(
      allLinks.some((l) => l.source === "node:total-income" && l.target === "node:total-expense"),
      false
    );
  });

  it("assigns missing category_id to 'Chưa phân loại' without silently dropping", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "expense", category_id: null, amount: "250000.00" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
      lang: "vi",
    });
    assert.equal(agg.expenseGroups.length, 1);
    assert.equal(agg.expenseGroups[0].label, "Chưa phân loại");
    assert.equal(agg.expenseGroups[0].decimal, "250000.00");
    assert.equal(matchesSankeyNodeFilter(txs[0], agg.expenseGroups[0].filterSpec), true);
  });

  it("excludes internal transfers and credit-card payments", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "income", category_id: 1, amount: "10000000.00" },
      { id: "t2", account_id: "acc-vnd", kind: "transfer", category_id: null, amount: "3000000.00" },
      { id: "t3", account_id: "acc-vnd", kind: "expense", source: "transfer", amount: "2000000.00" },
      { id: "t4", account_id: "acc-vnd", kind: "expense", source: "card_payment", amount: "4000000.00" },
      { id: "t5", account_id: "acc-vnd", kind: "expense", category_id: 10, amount: "1000000.00", source: "manual" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
    });
    assert.equal(agg.totalIncomeDecimal, "10000000.00");
    assert.equal(agg.totalExpenseDecimal, "1000000.00");
    assert.equal(agg.excludedTransferCount, 3);
  });

  it("prevents mixing multi-currency amounts directly and handles FX conversion safely", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "income", category_id: 1, amount: "10000000.00" },
      { id: "t2", account_id: "acc-usd", kind: "income", category_id: 1, amount: "100.00" },
      { id: "t3", account_id: "acc-gbp", kind: "expense", category_id: 10, amount: "50.00" },
    ];

    // Native VND mode: ignores USD & GBP without adding them
    const nativeVnd = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      currencyMode: "VND",
      baseCurrency: "VND",
    });
    assert.equal(nativeVnd.totalIncomeDecimal, "10000000.00");
    assert.equal(nativeVnd.totalExpenseDecimal, "0.00");
    assert.equal(nativeVnd.otherCurrencyCount, 2);

    // Converted mode with USD rate only (GBP missing rate -> excluded cleanly)
    const converted = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      currencyMode: "ALL_CONVERTED",
      baseCurrency: "VND",
      rateMap: { USD: "25000.00" },
    });
    assert.equal(converted.totalIncomeDecimal, "12500000.00");
    assert.equal(converted.totalExpenseDecimal, "0.00");
    assert.equal(converted.usedLatestFxConversion, true);
    assert.equal(converted.excludedForeignCount, 1);
    assert.deepEqual(converted.missingRateCurrencies, ["GBP"]);
  });

  it("builds 2-level category -> subcategory hierarchy and filters by stable IDs", () => {
    const txs = [
      { id: "t1", account_id: "acc-vnd", kind: "income", category_id: 1, amount: "10000000.00" },
      { id: "t2", account_id: "acc-vnd", kind: "expense", category_id: 10, subcategory_id: 101, amount: "1500000.00" },
      { id: "t3", account_id: "acc-vnd", kind: "expense", category_id: 10, subcategory_id: 102, amount: "500000.00" },
      { id: "t4", account_id: "acc-vnd", kind: "expense", category_id: 11, subcategory_id: null, amount: "3000000.00" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      subcategoryMap: SUBCATEGORIES,
      baseCurrency: "VND",
      groupBy: "category_sub",
    });
    assert.equal(agg.hasSubcategories, true);
    const foodGrp = agg.expenseGroups.find((g) => g.rawKey === "10");
    assert.ok(foodGrp);
    assert.equal(foodGrp.children.length, 2);

    const marketSub = foodGrp.children.find((c) => c.rawKey === "101");
    assert.equal(marketSub.label, "Đi chợ");
    assert.equal(matchesSankeyNodeFilter(txs[1], marketSub.filterSpec), true);
    assert.equal(matchesSankeyNodeFilter(txs[2], marketSub.filterSpec), false);
    assert.equal(matchesSankeyNodeFilter(txs[3], marketSub.filterSpec), false);
  });

  it("collapses Top-N into 'Khác' while preserving exact BigInt sum and member drill-down", () => {
    const txs = [
      { id: "e1", account_id: "acc-vnd", kind: "expense", category_id: 10, amount: "500.00" },
      { id: "e2", account_id: "acc-vnd", kind: "expense", category_id: 11, amount: "400.00" },
      { id: "e3", account_id: "acc-vnd", kind: "expense", category_id: 12, amount: "300.00" },
      { id: "e4", account_id: "acc-vnd", kind: "expense", category_id: 13, amount: "100.00" },
    ];
    const agg = aggregateCashFlow({
      transactions: txs,
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
      groupBy: "category",
      topN: 2,
    });
    assert.equal(agg.expenseGroups.length, 3);
    const other = agg.expenseGroups[2];
    assert.equal(other.isOther, true);
    assert.equal(other.decimal, "400.00");

    // Verify sum of all groups equals totalExpenseCents exactly
    const sumGroups = agg.expenseGroups.reduce((acc, g) => acc + g.cents, 0n);
    assert.equal(sumGroups, agg.totalExpenseCents);

    // Drill-down on "Khác" matches e3 and e4, not e1/e2
    assert.equal(matchesSankeyNodeFilter(txs[0], other.filterSpec), false);
    assert.equal(matchesSankeyNodeFilter(txs[2], other.filterSpec), true);
    assert.equal(matchesSankeyNodeFilter(txs[3], other.filterSpec), true);
  });

  it("never mutates input transaction records", () => {
    const tx = Object.freeze({
      id: "frozen-1",
      account_id: "acc-vnd",
      kind: "income",
      category_id: 1,
      amount: "1000.00",
    });
    const agg = aggregateCashFlow({
      transactions: [tx],
      accountMap: ACCOUNTS,
      categoryMap: CATEGORIES,
      baseCurrency: "VND",
    });
    assert.equal(agg.totalIncomeDecimal, "1000.00");
  });
});
