import { chromium } from "playwright";
const pages = (process.argv[2] ?? "charges").split(",");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
  await p.request.post("http://localhost:3000/api/auth/login", { data: { identifier: "09153031310", password: "Demo@12345" }, headers: { origin: "http://localhost:3000" } });
  const items = (await (await p.request.get("http://localhost:3000/api/buildings")).json()).items;
  const bid = items.find((i: { buildingName: string }) => i.buildingName.includes("ولی")).buildingId;
  for (const pg of pages) {
    await p.goto(`http://localhost:3000/b/${bid}/${pg}`, { waitUntil: "networkidle", timeout: 90000 });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `/tmp/ui/v_${pg.replace(/\W/g, "_")}.png` });
  }
  if (errs.length) console.log(errs.join("\n"));
  await b.close();
})();
