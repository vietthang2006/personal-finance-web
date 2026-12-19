import fs from "node:fs";
import path from "node:path";
import { DEMO_CONFIG } from "./config.mjs";

/**
 * STAGE 2 ONLY — Authenticates the disposable demo account using env variables:
 *   DEMO_EMAIL & DEMO_PASSWORD (never hardcoded, never committed).
 * Saves browser storageState to playwright/.auth/demo.json (git-ignored).
 */
async function main() {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;

  if (!email || !password) {
    console.error(
      "Missing DEMO_EMAIL or DEMO_PASSWORD. Set them in your shell before running npm run demo:auth."
    );
    process.exit(1);
  }

  const { chromium } = await import("playwright");
  fs.mkdirSync(path.dirname(DEMO_CONFIG.authStatePath), { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: DEMO_CONFIG.viewport });
  const page = await context.newPage();

  await page.goto(`${DEMO_CONFIG.baseUrl}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(/email|tên đăng nhập/i).first().fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.locator('button[type="submit"]').click();

  await page.waitForURL(/\/dashboard/, { timeout: 15000 });
  await context.storageState({ path: DEMO_CONFIG.authStatePath });
  console.log(`Saved demo auth state to ${DEMO_CONFIG.authStatePath}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
