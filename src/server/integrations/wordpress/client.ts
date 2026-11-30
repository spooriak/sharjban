// Pull-sync: ask the WordPress Bridge plugin for the current subscription state (reconciliation).
import { z } from "zod";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { sign } from "./hmac";
import { subscriptionDataSchema } from "./schemas";
import { applySubscriptionEvent } from "./subscriptions";

const responseSchema = z.object({
  subscriptions: z.array(subscriptionDataSchema.extend({ updated_at: z.iso.datetime({ offset: true }).optional().nullable() })),
});

export async function fetchWpSubscriptions(wpUserId: bigint) {
  const base = process.env.WORDPRESS_URL;
  const secret = process.env.WORDPRESS_API_SECRET;
  if (!base || !secret) throw new AppError("BAD_REQUEST", "اتصال به وردپرس پیکربندی نشده است.");
  // Canonical signed payload (independent of WordPress install path): "GET /wp-bridge/v1/subscriptions?wp_user_id=ID"
  const route = `/wp-bridge/v1/subscriptions?wp_user_id=${wpUserId}`;
  const ts = Math.floor(Date.now() / 1000);
  const url = new URL(`${base.replace(/\/$/, "")}/wp-json${route}`);
  const res = await fetch(url, {
    headers: { "x-wpb-timestamp": String(ts), "x-wpb-signature": sign(secret, ts, `GET ${route}`), accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new AppError("BAD_REQUEST", `پاسخ نامعتبر از وردپرس (${res.status}).`);
  return responseSchema.parse(await res.json()).subscriptions;
}

/** Reconcile one workspace's subscription with WordPress. */
export async function syncWorkspace(workspaceId: string) {
  const sub = await prisma.subscription.findUnique({ where: { workspaceId } });
  if (!sub?.wpUserId) throw new AppError("BAD_REQUEST", "این حساب به کاربر وردپرس متصل نیست.");
  const list = await fetchWpSubscriptions(sub.wpUserId);
  const match = list.find((s) => s.subscription_id === sub.wpSubscriptionId) ?? list[0];
  if (!match) {
    await prisma.subscription.update({ where: { id: sub.id }, data: { lastSyncedAt: new Date() } });
    return { changed: false };
  }
  const occurredAt = match.updated_at ? new Date(match.updated_at) : new Date();
  const type =
    match.status === "expired" ? "subscription.expired"
    : match.status === "cancelled" || match.status === "pending-cancel" ? "subscription.cancelled"
    : match.status === "on-hold" || match.status === "suspended" || match.status === "pending" ? "subscription.suspended"
    : match.payment_status === "refunded" ? "payment.refunded"
    : "subscription.plan_changed";
  const r = await prisma.$transaction((tx) => applySubscriptionEvent(tx, type, { ...match, status: match.status ?? "active" }, occurredAt, { fromSync: true }));
  await prisma.subscription.update({ where: { id: sub.id }, data: { lastSyncedAt: new Date() } });
  return { changed: r.result === "applied" };
}
