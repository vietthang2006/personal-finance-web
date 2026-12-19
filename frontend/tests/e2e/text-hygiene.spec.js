import { expect, test } from "@playwright/test";

const ROUTES = [
  "/",
  "/dashboard",
  "/accounts",
  "/transactions",
  "/imports",
  "/budgets",
  "/goals",
  "/profile",
  "/admin",
];

const FORBIDDEN_PATTERNS = [
  { name: "empty-dash-parens", regex: /\(—\)|\(\s*-\s*\)/ },
  { name: "undefined-literal", regex: /\bundefined\b/ },
  { name: "null-literal", regex: /\bnull\b/ },
  { name: "nan-literal", regex: /\bNaN\b/ },
  { name: "object-coercion", regex: /\[object\s/ },
  { name: "uninterpolated-template", regex: /\$\{/ },
  { name: "raw-decimal-vnd", regex: /\d{4,}\.\d{2}\s*đ/i },
  { name: "screaming-snake-enum", regex: /\b[A-Z]{2,}_[A-Z0-9_]{2,}\b/ },
  { name: "raw-category-code", regex: /\b(other_expense|other_income|food_dining)\b/ },
];

for (const lang of ["vi", "en"]) {
  test.describe(`Text hygiene audit (${lang.toUpperCase()})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((l) => {
        window.localStorage.setItem("pf_lang", l);
      }, lang);
    });

    for (const route of ROUTES) {
      test(`no leaked strings or raw enums on ${route}`, async ({ page }) => {
        const consoleErrors = [];
        page.on("console", (msg) => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        });

        await page.goto(route, { waitUntil: "networkidle" });
        const bodyText = await page.locator("body").innerText();

        for (const rule of FORBIDDEN_PATTERNS) {
          expect(
            bodyText,
            `[${lang}] ${route} leaked pattern "${rule.name}"`
          ).not.toMatch(rule.regex);
        }

        expect(consoleErrors, `[${lang}] ${route} console errors`).toEqual([]);
      });
    }
  });
}
