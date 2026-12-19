import fs from "node:fs";
import path from "node:path";
import { DEMO_CONFIG } from "./config.mjs";
import { hideAnnotation, showAnnotation } from "./annotations.mjs";
import { injectDemoCursor, smoothMoveTo } from "./cursor.mjs";

/**
 * STAGE 2 — Automated read-only product walkthrough recorder (1920x1080).
 * Strictly blocks all POST/PUT/PATCH/DELETE requests to backend APIs.
 */
async function main() {
  if (!fs.existsSync(DEMO_CONFIG.authStatePath)) {
    console.error("Missing auth state. Run npm run demo:auth first.");
    process.exit(1);
  }

  fs.mkdirSync(DEMO_CONFIG.rawVideoDir, { recursive: true });
  fs.mkdirSync(DEMO_CONFIG.screenshotsDir, { recursive: true });

  const { chromium } = await import("playwright");
  const blockedRequests = [];

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: DEMO_CONFIG.viewport,
    deviceScaleFactor: 2,
    storageState: DEMO_CONFIG.authStatePath,
    recordVideo: {
      dir: DEMO_CONFIG.rawVideoDir,
      size: DEMO_CONFIG.viewport,
    },
  });

  const page = await context.newPage();
  await injectDemoCursor(page);

  // Strict read-only network guard
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = req.url();
    const method = req.method().toUpperCase();
    if (DEMO_CONFIG.apiUrlPattern.test(url) && DEMO_CONFIG.blockedMethods.has(method)) {
      blockedRequests.push({ method, url });
      await route.abort("blockedbyclient");
      return;
    }
    await route.continue();
  });

  async function gentleScroll(deltaY, steps = 16, waitMs = 900) {
    for (let i = 0; i < steps; i += 1) {
      await page.mouse.wheel(0, deltaY / steps);
      await page.waitForTimeout(35);
    }
    await page.waitForTimeout(waitMs);
  }

  // 1. Dashboard Overview
  await page.goto(`${DEMO_CONFIG.baseUrl}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await showAnnotation(page, {
    title: "Toàn cảnh tài chính cá nhân",
    body: "Tổng hợp tài sản ròng, thu nhập, chi tiêu và tỷ lệ tiết kiệm trong một màn hình.",
  });
  await page.mouse.move(480, 260, { steps: 24 });
  await page.waitForTimeout(1200);
  await gentleScroll(340, 18, 1200);
  await page.screenshot({ path: path.join(DEMO_CONFIG.screenshotsDir, "dashboard.png") });
  await gentleScroll(-340, 14, 500);
  await hideAnnotation(page);
  await page.waitForTimeout(250);

  // 2. Accounts & Multi-currency
  const accountsLink = page.getByRole("link", { name: /Ví & thẻ|Accounts/i }).first();
  if (await accountsLink.isVisible().catch(() => false)) {
    await smoothMoveTo(page, accountsLink, 24);
    await page.mouse.down();
    await page.waitForTimeout(120);
    await page.mouse.up();
    await accountsLink.click();
    await page.waitForURL(/\/accounts/, { timeout: 10000 }).catch(() => {});
  } else {
    await page.goto(`${DEMO_CONFIG.baseUrl}/accounts`, { waitUntil: "networkidle" });
  }
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(700);
  await showAnnotation(page, {
    title: "Quản lý mọi ví tại một nơi",
    body: "Tách bạch rõ tài sản ngân hàng, tiền mặt, tiết kiệm và dư nợ thẻ tín dụng.",
  });
  await page.mouse.move(760, 380, { steps: 22 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(DEMO_CONFIG.screenshotsDir, "accounts.png") });
  await hideAnnotation(page);
  await page.waitForTimeout(250);

  // 3. Transactions Ledger
  const txLink = page.getByRole("link", { name: /Giao dịch|Transactions/i }).first();
  if (await txLink.isVisible().catch(() => false)) {
    await smoothMoveTo(page, txLink, 24);
    await txLink.click();
    await page.waitForURL(/\/transactions/, { timeout: 10000 }).catch(() => {});
  } else {
    await page.goto(`${DEMO_CONFIG.baseUrl}/transactions`, { waitUntil: "networkidle" });
  }
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(700);
  await showAnnotation(page, {
    title: "Hiểu rõ từng khoản thu & chi",
    body: "84 giao dịch mẫu đã nhập từ sao kê CSV chuẩn — tìm kiếm, lọc và đối chiếu tức thì.",
  });
  await gentleScroll(260, 16, 1300);
  await page.screenshot({ path: path.join(DEMO_CONFIG.screenshotsDir, "transactions.png") });
  await gentleScroll(-260, 12, 400);
  await hideAnnotation(page);
  await page.waitForTimeout(250);

  // 4. Reports & Cash Flow Sankey
  const reportsLink = page.getByRole("link", { name: /Báo cáo|Reports/i }).first();
  if (await reportsLink.isVisible().catch(() => false)) {
    await smoothMoveTo(page, reportsLink, 24);
    await reportsLink.click();
    await page.waitForURL(/\/reports/, { timeout: 10000 }).catch(() => {});
  } else {
    await page.goto(`${DEMO_CONFIG.baseUrl}/reports`, { waitUntil: "networkidle" });
  }
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(900);
  await showAnnotation(page, {
    title: "Sơ đồ dòng tiền trực quan (Sankey)",
    body: "Theo dõi nguồn thu nhập, thặng dư và phân bổ chi tiêu chính xác từng đồng.",
  });
  await gentleScroll(320, 18, 1200);
  await page.mouse.move(920, 520, { steps: 26 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(DEMO_CONFIG.screenshotsDir, "reports-sankey.png") });
  await hideAnnotation(page);
  await page.waitForTimeout(250);

  // 5. Budgets
  const budgetLink = page.getByRole("link", { name: /Ngân sách|Budgets/i }).first();
  if (await budgetLink.isVisible().catch(() => false)) {
    await smoothMoveTo(page, budgetLink, 24);
    await budgetLink.click();
    await page.waitForURL(/\/budgets/, { timeout: 10000 }).catch(() => {});
  } else {
    await page.goto(`${DEMO_CONFIG.baseUrl}/budgets`, { waitUntil: "networkidle" });
  }
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(700);
  await showAnnotation(page, {
    title: "Kiểm soát ngân sách chủ động",
    body: "Theo dõi hạn mức từng danh mục và nhận cảnh báo sớm khi gần chạm ngưỡng.",
  });
  await page.mouse.move(820, 360, { steps: 20 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(DEMO_CONFIG.screenshotsDir, "budgets.png") });
  await hideAnnotation(page);
  await page.waitForTimeout(250);

  // 6. Goals
  const goalsLink = page.getByRole("link", { name: /Mục tiêu|Goals/i }).first();
  if (await goalsLink.isVisible().catch(() => false)) {
    await smoothMoveTo(page, goalsLink, 24);
    await goalsLink.click();
    await page.waitForURL(/\/goals/, { timeout: 10000 }).catch(() => {});
  } else {
    await page.goto(`${DEMO_CONFIG.baseUrl}/goals`, { waitUntil: "networkidle" });
  }
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(700);
  await showAnnotation(page, {
    title: "Tiến bước bền bỉ tới mục tiêu",
    body: "Xây dựng quỹ dự phòng và các mục tiêu tích lũy với số tiền cần góp mỗi tháng.",
  });
  await page.mouse.move(780, 380, { steps: 20 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(DEMO_CONFIG.screenshotsDir, "goals.png") });
  await hideAnnotation(page);
  await page.waitForTimeout(250);

  // 7. Return to Dashboard Outro
  await page.goto(`${DEMO_CONFIG.baseUrl}/dashboard`, { waitUntil: "networkidle" });
  await showAnnotation(page, {
    title: "FINP — Quản lý tài chính cá nhân thông minh",
    body: "Gọn gàng, chính xác và hoàn toàn riêng tư cho bạn.",
  });
  await page.waitForTimeout(2200);
  await hideAnnotation(page);

  const videoPath = await page.video()?.path();
  await context.close();
  await browser.close();

  console.log(JSON.stringify({ recorded: true, videoPath, blockedRequests }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
