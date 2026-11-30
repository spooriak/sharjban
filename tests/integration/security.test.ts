import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { resetDb, makeBuilding, addMember, makeUser } from "./helpers";
import { call, sessionCookie } from "./http";
import { resetRateLimits } from "@/server/rate-limit";
import * as Units from "@/app/api/buildings/[buildingId]/units/route";
import * as UnitOne from "@/app/api/buildings/[buildingId]/units/[unitId]/route";
import * as Charges from "@/app/api/buildings/[buildingId]/charges/route";
import * as Payments from "@/app/api/buildings/[buildingId]/payments/route";
import * as Notice from "@/app/api/buildings/[buildingId]/payments/notice/route";
import * as Statement from "@/app/api/buildings/[buildingId]/statement/[unitId]/route";
import * as Expenses from "@/app/api/buildings/[buildingId]/expenses/route";
import * as Settings from "@/app/api/buildings/[buildingId]/settings/route";
import * as Attachments from "@/app/api/buildings/[buildingId]/attachments/route";
import * as Files from "@/app/api/buildings/[buildingId]/files/[fileId]/route";
import * as Login from "@/app/api/auth/login/route";
import { hashPassword } from "@/server/auth/password";

beforeEach(async () => {
  await resetDb();
  resetRateLimits();
});

describe("authentication", () => {
  it("rejects anonymous API access", async () => {
    const { building } = await makeBuilding(1);
    const r = await call(Units.GET, { params: { buildingId: building.id } });
    expect(r.status).toBe(401);
  });

  it("logs in with mobile + password, sets an HttpOnly cookie, and rejects bad passwords", async () => {
    await prisma.user.create({ data: { name: "x", mobile: "09121112233", passwordHash: await hashPassword("Correct#Pass1") } });
    const bad = await call(Login.POST, { method: "POST", body: { identifier: "۰۹۱۲۱۱۱۲۲۳۳", password: "wrong" } });
    expect(bad.status).toBe(401);
    const ok = await call(Login.POST, { method: "POST", body: { identifier: "۰۹۱۲۱۱۱۲۲۳۳", password: "Correct#Pass1" } });
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/bf_session=/);
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toContain("samesite=lax");
  });

  it("rate-limits repeated login attempts", async () => {
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await call(Login.POST, { method: "POST", body: { identifier: "09120000001", password: "x" } })).status;
    expect(last).toBe(429);
  });

  it("blocks cross-origin mutations (CSRF)", async () => {
    const { building, admin, units } = await makeBuilding(1);
    const cookie = await sessionCookie(admin.id);
    const r = await call(UnitOne.PUT, { method: "PUT", cookie, origin: "https://evil.example", params: { buildingId: building.id, unitId: units[0].id }, body: {} });
    expect(r.status).toBe(403);
  });
});

describe("tenant isolation", () => {
  it("never exposes another building's data, even with a valid session", async () => {
    const a = await makeBuilding(2);
    const b = await makeBuilding(2);
    const cookieA = await sessionCookie(a.admin.id);
    // List of building B with A's session → 404 (no existence leak)
    expect((await call(Units.GET, { cookie: cookieA, params: { buildingId: b.building.id } })).status).toBe(404);
    // Unit of B through A's building path → 404
    expect((await call(UnitOne.GET, { cookie: cookieA, params: { buildingId: a.building.id, unitId: b.units[0].id } })).status).toBe(404);
    // Posting a payment for B's unit into A's building is rejected
    const r = await call(Payments.POST, { method: "POST", cookie: cookieA, params: { buildingId: a.building.id }, body: { unitId: b.units[0].id, fundId: a.fund.id, amount: "1000", date: "2026-10-01" } });
    expect(r.status).toBe(422);
    // Using B's fund from A's building is rejected
    const r2 = await call(Payments.POST, { method: "POST", cookie: cookieA, params: { buildingId: a.building.id }, body: { unitId: a.units[0].id, fundId: b.fund.id, amount: "1000", date: "2026-10-01" } });
    expect(r2.status).toBe(422);
    // Charge with B's category from A
    const r3 = await call(Charges.POST, { method: "POST", cookie: cookieA, params: { buildingId: a.building.id }, body: { unitIds: [a.units[0].id], method: "EQUAL", amount: "100", categoryId: b.cat("نظافت ساختمان").id, date: "2026-10-01" } });
    expect(r3.status).toBe(422);
    expect(await prisma.ledgerEntry.count({ where: { buildingId: b.building.id } })).toBe(0);
  });
});

describe("role-based authorization", () => {
  it("residents see only their own unit and cannot write finance", async () => {
    const { building, units, fund } = await makeBuilding(2);
    const res = await addMember(building.id, "RESIDENT", units[0].id);
    const cookie = await sessionCookie(res.user.id);
    expect((await call(Statement.GET, { cookie, params: { buildingId: building.id, unitId: units[0].id } })).status).toBe(200);
    expect((await call(Statement.GET, { cookie, params: { buildingId: building.id, unitId: units[1].id } })).status).toBe(404);
    expect((await call(Units.GET, { cookie, params: { buildingId: building.id } })).status).toBe(403);
    const pay = await call(Payments.POST, { method: "POST", cookie, params: { buildingId: building.id }, body: { unitId: units[0].id, fundId: fund.id, amount: "1000", date: "2026-10-01" } });
    expect(pay.status).toBe(403);
    // ...but may submit a payment notice for their own unit only
    expect((await call(Notice.POST, { method: "POST", cookie, params: { buildingId: building.id }, body: { unitId: units[0].id, amount: "1000", date: "2026-10-01" } })).status).toBe(200);
    expect((await call(Notice.POST, { method: "POST", cookie, params: { buildingId: building.id }, body: { unitId: units[1].id, amount: "1000", date: "2026-10-01" } })).status).toBe(404);
  });

  it("board members can read but not write; accountants cannot change settings", async () => {
    const { building, fund, cat } = await makeBuilding(1);
    const board = await addMember(building.id, "BOARD_MEMBER");
    const acc = await addMember(building.id, "ACCOUNTANT");
    const cb = await sessionCookie(board.user.id);
    const ca = await sessionCookie(acc.user.id);
    expect((await call(Expenses.GET, { cookie: cb, params: { buildingId: building.id } })).status).toBe(200);
    const body = { categoryId: cat("نظافت ساختمان").id, fundId: fund.id, amount: "5000", date: "2026-10-01" };
    expect((await call(Expenses.POST, { method: "POST", cookie: cb, params: { buildingId: building.id }, body })).status).toBe(403);
    expect((await call(Expenses.POST, { method: "POST", cookie: ca, params: { buildingId: building.id }, body })).status).toBe(200);
    expect((await call(Settings.PUT, { method: "PUT", cookie: ca, params: { buildingId: building.id }, body: {} })).status).toBe(403);
  });
});

describe("subscription access policy", () => {
  it("expired subscriptions keep read access but lose write access", async () => {
    const { building, admin, fund, cat } = await makeBuilding(1);
    await prisma.subscription.updateMany({ data: { status: "EXPIRED" } });
    const cookie = await sessionCookie(admin.id);
    expect((await call(Expenses.GET, { cookie, params: { buildingId: building.id } })).status).toBe(200);
    const r = await call(Expenses.POST, { method: "POST", cookie, params: { buildingId: building.id }, body: { categoryId: cat("نظافت ساختمان").id, fundId: fund.id, amount: "5000", date: "2026-10-01" } });
    expect(r.status).toBe(403);
    expect(r.json.error?.code).toBe("SUBSCRIPTION_READ_ONLY");
    expect(await prisma.unit.count({ where: { buildingId: building.id } })).toBe(1); // nothing deleted
  });

  it("active subscription past its expiry date is treated as expired", async () => {
    const { building, admin, fund, cat } = await makeBuilding(1);
    await prisma.subscription.updateMany({ data: { expiresAt: new Date(Date.now() - 86_400_000) } });
    const cookie = await sessionCookie(admin.id);
    const r = await call(Expenses.POST, { method: "POST", cookie, params: { buildingId: building.id }, body: { categoryId: cat("نظافت ساختمان").id, fundId: fund.id, amount: "5000", date: "2026-10-01" } });
    expect(r.json.error?.code).toBe("SUBSCRIPTION_READ_ONLY");
  });
});

describe("file security", () => {
  it("rejects disguised files and serves private files with no-store to members only", async () => {
    const { building, admin, fund, cat } = await makeBuilding(1);
    const cookie = await sessionCookie(admin.id);
    const exp = await call(Expenses.POST, { method: "POST", cookie, params: { buildingId: building.id }, body: { categoryId: cat("نظافت ساختمان").id, fundId: fund.id, amount: "5000", date: "2026-10-01" } });
    const id = (exp.json.item as { id: string }).id;
    const upload = async (bytes: Uint8Array, name: string) => {
      const form = new FormData();
      form.set("type", "expense");
      form.set("id", id);
      form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], name));
      const { NextRequest } = await import("next/server");
      const req = new NextRequest(`http://localhost:3000/api/x`, { method: "POST", headers: { cookie, origin: "http://localhost:3000" }, body: form });
      const res = await Attachments.POST(req, { params: Promise.resolve({ buildingId: building.id }) });
      return { status: res.status, json: await res.json() };
    };
    const evil = await upload(new TextEncoder().encode("<script>alert(1)</script>"), "invoice.pdf");
    expect(evil.status).toBe(422);
    const pdf = await upload(new TextEncoder().encode("%PDF-1.4\n%test\n"), "../../factor.pdf");
    expect(pdf.status).toBe(200);
    const fileId = pdf.json.item.id;
    const att = await prisma.attachment.findUniqueOrThrow({ where: { id: fileId } });
    expect(att.storageKey.startsWith(`${building.id}/`)).toBe(true);
    expect(att.originalName).toBe("factor.pdf");
    const dl = await call(Files.GET, { cookie, params: { buildingId: building.id, fileId } });
    expect(dl.status).toBe(200);
    expect(dl.headers.get("cache-control")).toContain("no-store");
    const outsider = await makeUser("بیگانه");
    const other = await call(Files.GET, { cookie: await sessionCookie(outsider.id), params: { buildingId: building.id, fileId } });
    expect(other.status).toBe(404);
  });
});
