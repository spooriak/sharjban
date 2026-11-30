import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { resetDb } from "./helpers";
import { call } from "./http";
import { sign } from "@/server/integrations/wordpress/hmac";
import { resetRateLimits } from "@/server/rate-limit";
import * as Webhook from "@/app/api/integrations/wordpress/webhook/route";
import * as SsoToken from "@/app/api/integrations/wordpress/sso/token/route";
import * as SsoCallback from "@/app/api/auth/sso/callback/route";
import { NextRequest } from "next/server";

const SECRET = "test-webhook-secret-0123456789";
const SSO = "test-sso-secret-0123456789abcd";
process.env.WORDPRESS_WEBHOOK_SECRET = SECRET;
process.env.WORDPRESS_SSO_SECRET = SSO;
process.env.WP_PLAN_MAP = JSON.stringify({ "101": "basic", "202": "advanced" });
process.env.APP_URL = "http://localhost:3000";

beforeEach(async () => {
  await resetDb();
  resetRateLimits();
});

let n = 0;
function event(type: string, data: Record<string, unknown> = {}, occurredAt = new Date()) {
  n++;
  return {
    id: `evt_test_${n}_${Date.now()}`,
    type,
    occurred_at: occurredAt.toISOString(),
    data: { wp_user_id: 42, email: "owner@example.com", display_name: "مالک وردپرس", subscription_id: "wcs-9", plan_id: "101", status: "active", start_date: "2026-01-01T00:00:00Z", expires_at: "2027-01-01T00:00:00Z", payment_status: "paid", ...data },
  };
}

async function send(body: unknown, opts: { secret?: string; ts?: number } = {}) {
  const raw = JSON.stringify(body);
  const ts = opts.ts ?? Math.floor(Date.now() / 1000);
  return call(Webhook.POST, { method: "POST", raw, origin: null, headers: { "content-type": "application/json", "x-wpb-timestamp": String(ts), "x-wpb-signature": sign(opts.secret ?? SECRET, ts, raw) } });
}

describe("webhook security", () => {
  it("rejects bad signatures and stale timestamps", async () => {
    expect((await send(event("subscription.activated"), { secret: "wrong-secret-0123456789abc" })).status).toBe(401);
    expect((await send(event("subscription.activated"), { ts: Math.floor(Date.now() / 1000) - 3600 })).status).toBe(401);
    expect(await prisma.subscriptionEvent.count()).toBe(0);
  });

  it("rejects a tampered body", async () => {
    const e = event("subscription.activated");
    const raw = JSON.stringify(e);
    const ts = Math.floor(Date.now() / 1000);
    const sig = sign(SECRET, ts, raw);
    const tampered = raw.replace('"101"', '"202"');
    const r = await call(Webhook.POST, { method: "POST", raw: tampered, origin: null, headers: { "x-wpb-timestamp": String(ts), "x-wpb-signature": sig } });
    expect(r.status).toBe(401);
  });
});

describe("subscription lifecycle", () => {
  it("activation creates user (by WP id), workspace and subscription; redelivery is idempotent", async () => {
    const e = event("subscription.activated");
    expect((await send(e)).status).toBe(200);
    const dup = await send(e);
    expect(dup.json.duplicate).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { wpUserId: 42n } });
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "wcs-9" } });
    expect(sub.status).toBe("ACTIVE");
    expect(sub.planCode).toBe("basic");
    expect(await prisma.workspace.count({ where: { ownerId: user.id } })).toBe(1);
    expect(await prisma.subscriptionEvent.count()).toBe(1);
  });

  it("does not link accounts by email alone", async () => {
    const existing = await prisma.user.create({ data: { name: "local", email: "owner@example.com" } });
    await send(event("subscription.activated"));
    const wpUser = await prisma.user.findUniqueOrThrow({ where: { wpUserId: 42n } });
    expect(wpUser.id).not.toBe(existing.id);
    expect(wpUser.email).toBeNull();
  });

  it("handles renewal, plan change, cancellation, expiry and refund", async () => {
    await send(event("subscription.activated", {}, new Date(Date.now() - 50_000)));
    await send(event("subscription.renewed", { expires_at: "2028-01-01T00:00:00Z" }, new Date(Date.now() - 40_000)));
    let s = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "wcs-9" } });
    expect(s.expiresAt?.toISOString()).toBe("2028-01-01T00:00:00.000Z");
    await send(event("subscription.plan_changed", { plan_id: "202" }, new Date(Date.now() - 30_000)));
    s = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "wcs-9" } });
    expect(s.planCode).toBe("advanced");
    await send(event("subscription.cancelled", { status: "pending-cancel" }, new Date(Date.now() - 20_000)));
    s = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "wcs-9" } });
    expect(s.status).toBe("CANCELLED");
    await send(event("subscription.expired", { status: "expired" }, new Date(Date.now() - 10_000)));
    s = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "wcs-9" } });
    expect(s.status).toBe("EXPIRED");
    await send(event("payment.refunded", {}, new Date()));
    s = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "wcs-9" } });
    expect(s.paymentStatus).toBe("REFUNDED");
    expect(s.status).toBe("SUSPENDED");
  });

  it("ignores out-of-order (stale) events", async () => {
    await send(event("subscription.expired", { status: "expired" }, new Date()));
    const r = await send(event("subscription.renewed", {}, new Date(Date.now() - 60_000)));
    expect(r.json.result).toBe("ignored");
    const s = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "wcs-9" } });
    expect(s.status).toBe("EXPIRED");
  });
});

describe("single sign-on", () => {
  async function issue() {
    const raw = JSON.stringify({ wp_user_id: 42, email: "owner@example.com", display_name: "مالک", redirect: "/buildings" });
    const ts = Math.floor(Date.now() / 1000);
    return call(SsoToken.POST, { method: "POST", raw, origin: null, headers: { "x-wpb-timestamp": String(ts), "x-wpb-signature": sign(SSO, ts, raw) } });
  }
  async function callback(token: string) {
    const form = new URLSearchParams({ token });
    const req = new NextRequest("http://localhost:3000/api/auth/sso/callback", { method: "POST", body: form, headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://www.example.com" } });
    return SsoCallback.POST(req);
  }

  it("issues a single-use token that creates a session exactly once", async () => {
    const r = await issue();
    expect(r.status).toBe(200);
    const token = r.json.token as string;
    expect(token.length).toBeGreaterThan(30);
    const stored = await prisma.ssoToken.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(token); // only the hash is stored
    const first = await callback(token);
    expect(first.status).toBe(303);
    expect(first.headers.get("location")).toBe("http://localhost:3000/buildings");
    expect(first.headers.get("set-cookie")).toMatch(/bf_session=/);
    const second = await callback(token);
    expect(second.headers.get("location")).toContain("/login?error=sso");
  });

  it("rejects expired tokens and unsigned token requests", async () => {
    const r = await issue();
    await prisma.ssoToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await callback(r.json.token as string);
    expect(res.headers.get("location")).toContain("/login?error=sso");
    const raw = JSON.stringify({ wp_user_id: 42 });
    const unsigned = await call(SsoToken.POST, { method: "POST", raw, origin: null, headers: { "x-wpb-timestamp": String(Math.floor(Date.now() / 1000)), "x-wpb-signature": "v1=00" } });
    expect(unsigned.status).toBe(401);
  });

  it("only accepts relative redirects", async () => {
    const { safeRedirect } = await import("@/server/integrations/wordpress/sso");
    expect(safeRedirect("https://evil.com")).toBeNull();
    expect(safeRedirect("//evil.com")).toBeNull();
    expect(safeRedirect("/b/x/dashboard")).toBe("/b/x/dashboard");
  });
});

describe("per-building subscriptions (Sharjban theme)", () => {
  it("creates the purchased building, caps units, and keeps buildings separate per purchase", async () => {
    const { loadBuildingContext } = await import("@/server/context");
    const { createUnit } = await import("@/server/services/unit.service");
    const base = { email: "09121234567@sharjban.tarhulu.com.invalid", mobile: "09121234567" };
    await send(event("subscription.activated", { ...base, subscription_id: "sjb-11", plan_id: "basic", building_name: "مجتمع یاس", units: 2 }));
    const user = await prisma.user.findUniqueOrThrow({ where: { wpUserId: 42n } });
    expect(user.email).toBeNull();
    expect(user.mobile).toBe("09121234567");
    const b1 = await prisma.building.findFirstOrThrow({ where: { name: "مجتمع یاس" } });
    const member = await prisma.buildingMember.findFirstOrThrow({ where: { buildingId: b1.id, userId: user.id } });
    expect(member.role).toBe("ADMIN");

    const ctx = await loadBuildingContext({ id: user.id, name: user.name, email: null, mobile: user.mobile, isPlatformAdmin: false }, b1.id);
    expect(ctx.plan).toBe("basic");
    const unit = (n: string) => ({ number: n, title: null, area: "100", residentsCount: 1, fixedCharge: 0n, description: null, parkingInfo: null, contacts: [], blockId: null, floor: null });
    await createUnit(ctx, unit("1"));
    await createUnit(ctx, unit("2"));
    await expect(createUnit(ctx, unit("3"))).rejects.toThrow(/ظرفیت/);

    // A second purchase for another building → separate workspace & building; renewal keeps the first.
    await send(event("subscription.activated", { ...base, subscription_id: "sjb-12", plan_id: "advanced", building_name: "برج نیلوفر", units: 40 }));
    expect(await prisma.building.count({ where: { members: { some: { userId: user.id } } } })).toBe(2);
    expect(await prisma.workspace.count({ where: { ownerId: user.id } })).toBe(2);
    await send(event("subscription.renewed", { ...base, subscription_id: "sjb-11", plan_id: "basic", building_name: "مجتمع یاس", units: 5, expires_at: "2028-01-01T00:00:00Z" }));
    const s1 = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "sjb-11" } });
    expect(s1.unitLimit).toBe(5);
    expect(await prisma.building.count({ where: { name: "مجتمع یاس" } })).toBe(1);
  });
});

describe("free signups", () => {
  it("gives a free workspace on first SSO login and upgrades it in place on purchase", async () => {
    const { ensureFreeWorkspace } = await import("@/server/integrations/wordpress/subscriptions");
    const { createBuilding } = await import("@/server/services/building.service");
    const u = await prisma.user.create({ data: { name: "رایگان", wpUserId: 77n, mobile: "09127770000" } });
    await ensureFreeWorkspace(u.id);
    await ensureFreeWorkspace(u.id); // idempotent
    expect(await prisma.workspace.count({ where: { ownerId: u.id } })).toBe(1);
    const b = await createBuilding({ id: u.id, name: u.name, email: null, mobile: u.mobile, isPlatformAdmin: false }, { name: "ساختمان گلها", address: null, currencyUnit: "TOMAN" });
    await send({ ...event("subscription.activated", { wp_user_id: 77, subscription_id: "sjb-90", plan_id: "basic", building_name: "ساختمان گلها", units: 10 }) });
    expect(await prisma.workspace.count({ where: { ownerId: u.id } })).toBe(1);
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "sjb-90" } });
    expect(sub.planCode).toBe("basic");
    expect((await prisma.building.findUniqueOrThrow({ where: { id: b.id } })).workspaceId).toBe(sub.workspaceId);
  });
});

describe("residential / commercial product lines", () => {
  it("maps commercial plan ids", async () => {
    const { planFor } = await import("@/server/integrations/wordpress/plan-map");
    expect(planFor("basic")).toEqual({ code: "basic", kind: "RESIDENTIAL" });
    expect(planFor("commercial-advanced")).toEqual({ code: "advanced", kind: "COMMERCIAL" });
    expect(planFor("biz_basic")).toEqual({ code: "basic", kind: "COMMERCIAL" });
    process.env.WP_PLAN_MAP = JSON.stringify({ "101": "basic", "202": "advanced", "303": "commercial:basic" });
    expect(planFor("303")).toEqual({ code: "basic", kind: "COMMERCIAL" });
    process.env.WP_PLAN_MAP = JSON.stringify({ "101": "basic", "202": "advanced" });
  });

  it("a commercial purchase provisions a commercial complex; the kind cannot be switched afterwards", async () => {
    const { createBuilding } = await import("@/server/services/building.service");
    const base = { mobile: "09121230000", wp_user_id: 55 };
    await send(event("subscription.activated", { ...base, subscription_id: "sjb-c1", plan_id: "commercial-basic", building_name: "پاساژ ستاره", units: 30 }));
    const b = await prisma.building.findFirstOrThrow({ where: { name: "پاساژ ستاره" }, include: { categories: true, funds: true } });
    expect(b.kind).toBe("COMMERCIAL");
    expect(b.funds[0].name).toBe("صندوق مجتمع");
    expect(b.categories.some((c) => c.name === "نگهبانی و حراست")).toBe(true);
    expect(b.categories.filter((c) => c.systemKey).length).toBe(2);
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "sjb-c1" } });
    expect(sub.buildingKind).toBe("COMMERCIAL");

    // Explicit building_kind from WordPress wins; a residential purchase cannot create a commercial building.
    await send(event("subscription.activated", { ...base, subscription_id: "sjb-r1", plan_id: "basic", building_kind: "residential", units: 10 }));
    const user = await prisma.user.findUniqueOrThrow({ where: { wpUserId: 55n } });
    const su = { id: user.id, name: user.name, email: null, mobile: user.mobile, isPlatformAdmin: false };
    const created = await createBuilding(su, { name: "ساختمان ارغوان", kind: "COMMERCIAL", address: null });
    expect(created.kind).toBe("RESIDENTIAL");
  });

  it("free workspaces may choose the kind, and a commercial purchase does not take over a residential free building", async () => {
    const { ensureFreeWorkspace } = await import("@/server/integrations/wordpress/subscriptions");
    const { createBuilding } = await import("@/server/services/building.service");
    const u = await prisma.user.create({ data: { name: "رایگان", wpUserId: 78n, mobile: "09127770001" } });
    await ensureFreeWorkspace(u.id);
    const b = await createBuilding({ id: u.id, name: u.name, email: null, mobile: u.mobile, isPlatformAdmin: false }, { name: "مجتمع نور", kind: "RESIDENTIAL", address: null });
    await send(event("subscription.activated", { wp_user_id: 78, subscription_id: "sjb-c2", plan_id: "commercial-advanced", building_name: "مجتمع نور", units: 20 }));
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { wpSubscriptionId: "sjb-c2" } });
    expect(sub.workspaceId).not.toBe(b.workspaceId);
    const buildings = await prisma.building.findMany({ where: { name: "مجتمع نور" }, orderBy: { createdAt: "asc" } });
    expect(buildings.map((x) => x.kind)).toEqual(["RESIDENTIAL", "COMMERCIAL"]);
  });
});
