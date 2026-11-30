/* End-to-end responsive smoke test (Playwright).
 * Logs in as each seeded role, visits every page at phone / tablet / desktop widths, and fails on
 * HTTP errors, uncaught page errors, console errors, or horizontal overflow of the page body.
 * Usage: BASE_URL=http://localhost:3000 npm run test:e2e   (requires `npm run db:seed` data)
 * Screenshots are written to test-results/screens/. */
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.SEED_PASSWORD ?? "Demo@12345";
const OUT = "test-results/screens";
const WIDTHS = [375, 768, 1440];

const STAFF_PAGES = ["dashboard", "statement", "charges", "receipts", "expenses", "funds", "units", "settings", "reports", "reports/receipts-by-block", "reports/journal", "announcements", "documents", "reminders", "contacts", "tickets", "subscription", "common-areas"];
const RESIDENT_PAGES = ["dashboard", "statement", "charges", "receipts", "expenses", "announcements", "documents", "common-areas"];
const ROLES = [
  { name: "manager", identifier: "09153031310", pages: STAFF_PAGES },
  { name: "accountant", identifier: "09150000002", pages: ["dashboard", "statement", "charges", "receipts", "expenses", "funds", "units", "reports"] },
  { name: "resident", identifier: "09150000005", pages: RESIDENT_PAGES },
  // Commercial section (seedCommercialDemo)
  { name: "biz-manager", identifier: "09150000020", pages: STAFF_PAGES },
  // The commercial demo hides expenses from shop operators (residentsCanViewExpenses=false).
  { name: "biz-tenant", identifier: "09150000021", pages: RESIDENT_PAGES.filter((p) => p !== "expenses") },
];

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const failures: string[] = [];
  let checked = 0;
  for (const role of ROLES) {
    for (const width of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: "fa-IR" });
      const page: Page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("favicon")) errors.push(`console: ${m.text().slice(0, 200)}`); });
      const login = await page.request.post(`${BASE}/api/auth/login`, { data: { identifier: role.identifier, password: PASSWORD }, headers: { origin: BASE } });
      if (!login.ok()) { failures.push(`${role.name}: login failed ${login.status()}`); continue; }
      const list = await (await page.request.get(`${BASE}/api/buildings`)).json();
      const bid = list.items[0].buildingId;
      for (const p of role.pages) {
        errors.length = 0;
        const res = await page.goto(`${BASE}/b/${bid}/${p}`, { waitUntil: "networkidle" });
        checked++;
        const status = res?.status() ?? 0;
        if (status !== 200) failures.push(`${role.name} ${width}px /${p}: HTTP ${status}`);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (overflow > 2) failures.push(`${role.name} ${width}px /${p}: horizontal overflow ${overflow}px`);
        if (errors.length) failures.push(`${role.name} ${width}px /${p}: ${errors.join(" | ")}`);
        await page.screenshot({ path: `${OUT}/${role.name}-${p.replace(/\//g, "_")}-${width}.png`, fullPage: true });
      }
      await ctx.close();
    }
  }
  await browser.close();
  console.log(`checked ${checked} page renders`);
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log("all responsive checks passed");
}

main().catch((e) => { console.error(e); process.exit(1); });
