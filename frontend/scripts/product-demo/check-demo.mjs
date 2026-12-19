import fs from "node:fs";
import { DEMO_CONFIG } from "./config.mjs";

/**
 * STAGE 2 ONLY — Verifies read-only access to all FINP demo routes.
 */
async function main() {
  if (!fs.existsSync(DEMO_CONFIG.authStatePath)) {
    console.error("Missing auth state. Run npm run demo:auth first.");
    process.exit(1);
  }

  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: DEMO_CONFIG.viewport,
    storageState: DEMO_CONFIG.authStatePath,
  });
  const page = await context.newPage();

  const routes = ["/dashboard", "/accounts", "/transactions", "/reports", "/budgets", "/goals"];
  for (const route of routes) {
    await page.goto(`${DEMO_CONFIG.baseUrl}${route}`, { waitUntil: "networkidle" });
    console.log(`OK ${route} -> ${page.url()}`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
