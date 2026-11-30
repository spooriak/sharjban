/* UI flow test: drives real forms in the browser against a running server with seed data.
 * 1) Manager creates a group charge (EQUAL division) through the dialog and sees it in the list.
 * 2) Manager approves the pending payment notice; it moves to approved.
 * 3) Resident submits a payment notice through the form. */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.SEED_PASSWORD ?? "Demo@12345";

async function main() {
  const browser = await chromium.launch();
  const fail = (m: string) => { console.error("FAIL:", m); process.exitCode = 1; };

  // Manager
  let page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByLabel("شماره موبایل یا ایمیل").fill("09153031310");
  await page.getByLabel("رمز عبور").fill(PASSWORD);
  await page.getByRole("button", { name: "ورود" }).click();
  await page.waitForURL(/\/b\/.+\/dashboard|\/buildings/);
  const bid = (await (await page.request.get(`${BASE}/api/buildings`)).json()).items[0].buildingId;

  await page.goto(`${BASE}/b/${bid}/charges`, { waitUntil: "networkidle" });
  const before = await page.locator("tbody tr").count();
  await page.getByRole("button", { name: "ثبت بدهی گروهی" }).click();
  await page.getByLabel("روش تقسیم").selectOption("EQUAL");
  await page.getByLabel("نوع بدهی").selectOption({ label: "نظافت ساختمان" });
  await page.locator('input[inputmode="numeric"]').first().fill("1100000");
  await page.getByLabel("توضیحات").fill("آزمون خودکار نظافت");
  await page.waitForTimeout(1200);
  const total = await page.getByText(/مجموع: /).last().innerText();
  if (!total.includes("۱,۱۰۰,۰۰۰")) fail(`preview total was "${total}"`);
  await page.getByRole("button", { name: "ذخیره" }).click();
  await page.getByText("بدهی ثبت شد").waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  const after = await page.locator("tbody tr").count();
  if (after !== before + 1) fail(`charge rows ${before} -> ${after}`);
  else console.log("ok: group charge created via UI");

  await page.goto(`${BASE}/b/${bid}/receipts?status=PENDING`, { waitUntil: "networkidle" });
  const pending = page.locator("tbody tr");
  if ((await pending.count()) === 0) fail("no pending notice");
  else {
    await pending.first().click();
    await page.getByRole("button", { name: "تایید", exact: true }).click();
    await page.getByText("واریزی تایید و در حساب واحد ثبت شد").waitFor({ timeout: 10000 });
    console.log("ok: payment notice approved via UI");
  }
  await page.close();

  // Resident
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByLabel("شماره موبایل یا ایمیل").fill("09150000005");
  await page.getByLabel("رمز عبور").fill(PASSWORD);
  await page.getByRole("button", { name: "ورود" }).click();
  await page.waitForURL(/\/b\/.+\/dashboard|\/buildings/);
  await page.goto(`${BASE}/b/${bid}/receipts?notice=1`, { waitUntil: "networkidle" });
  await page.locator('input[inputmode="numeric"]').first().fill("500000");
  await page.getByLabel("کد پیگیری").fill("998877");
  await page.getByRole("button", { name: "ارسال" }).click();
  await page.getByText("اعلام واریزی ثبت شد", { exact: false }).waitFor({ timeout: 10000 });
  console.log("ok: resident payment notice submitted via UI");
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
