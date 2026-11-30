// Applies WordPress subscription state to the application's workspace subscription.
import { prisma, type Tx } from "@/server/db";
import type { BuildingKind, SubscriptionStatus, SubscriptionPaymentStatus } from "@/generated/prisma/enums";
import { planFor } from "./plan-map";
import { provisionBuilding } from "@/server/services/building.service";
import { toLatinDigits } from "@/lib/digits";
import type { SubscriptionData, WebhookPayload } from "./schemas";

const STATUS_FROM_WP: Record<string, SubscriptionStatus> = {
  active: "ACTIVE",
  trial: "TRIAL",
  "pending-cancel": "CANCELLED",
  cancelled: "CANCELLED",
  expired: "EXPIRED",
  "on-hold": "SUSPENDED",
  suspended: "SUSPENDED",
  pending: "SUSPENDED",
};

const PAYMENT_FROM_WP: Record<string, SubscriptionPaymentStatus> = {
  paid: "PAID", pending: "PENDING", failed: "FAILED", refunded: "REFUNDED", none: "NONE",
};

function normalizeMobile(m?: string | null): string | null {
  if (!m) return null;
  const v = toLatinDigits(m).replace(/[\s-]/g, "").replace(/^\+98/, "0").replace(/^98(?=9\d{9}$)/, "0");
  return /^09\d{9}$/.test(v) ? v : null;
}

/** Placeholder addresses (e.g. "09xx@site.invalid" created by OTP-only sites) are not real e-mails. */
function realEmail(e?: string | null): string | null {
  if (!e) return null;
  return /\.invalid$/i.test(e.trim()) ? null : e.trim().toLowerCase();
}

/** Find or create the app user for a WordPress user. Linking is by wp_user_id only — never by email or mobile. */
export async function upsertWpUser(tx: Tx, d: { wp_user_id: number; email?: string | null; display_name?: string | null; mobile?: string | null }) {
  const wpUserId = BigInt(d.wp_user_id);
  const email = realEmail(d.email);
  const mobile = normalizeMobile(d.mobile);
  const existing = await tx.user.findUnique({ where: { wpUserId } });
  if (existing) {
    const data: { name?: string; mobile?: string } = {};
    if (d.display_name && d.display_name !== existing.name) data.name = d.display_name;
    if (mobile && !existing.mobile && !(await tx.user.findUnique({ where: { mobile } }))) data.mobile = mobile;
    return Object.keys(data).length ? tx.user.update({ where: { id: existing.id }, data }) : existing;
  }
  // Contact fields are stored only when not already used by another account (no implicit account linking).
  const emailTaken = email ? await tx.user.findUnique({ where: { email } }) : null;
  const mobileTaken = mobile ? await tx.user.findUnique({ where: { mobile } }) : null;
  return tx.user.create({
    data: { wpUserId, name: d.display_name ?? email ?? mobile ?? `کاربر ${d.wp_user_id}`, email: emailTaken ? null : email, mobile: mobileTaken ? null : mobile },
  });
}

/**
 * Workspace for a new WordPress subscription. Subscriptions are sold per building, so each new
 * subscription gets its own workspace — except that an owner's workspace without any subscription
 * (e.g. created before the first purchase) is reused.
 */
async function workspaceForNewSubscription(tx: Tx, userId: string, label: string, buildingName: string | null | undefined, kind: BuildingKind) {
  const empty = await tx.workspace.findFirst({ where: { ownerId: userId, subscription: { is: null } }, orderBy: { createdAt: "asc" } });
  if (empty) return { workspace: empty, upgrade: null };
  // Upgrade the free-plan workspace in place when it has no building yet or holds the purchased building.
  const freeWs = await tx.workspace.findMany({
    where: { ownerId: userId, subscription: { is: { planCode: "free", wpSubscriptionId: null } } },
    include: { buildings: { select: { name: true, kind: true } }, subscription: true },
    orderBy: { createdAt: "asc" },
  });
  // A free residential building is never turned into the commercial purchase (and vice versa).
  const match = freeWs.find((w) => w.buildings.length === 0 || (!!buildingName && w.buildings.some((b) => b.kind === kind && b.name.trim() === buildingName.trim())));
  if (match?.subscription) return { workspace: match, upgrade: match.subscription.id };
  const created = await tx.workspace.create({ data: { name: label, ownerId: userId } });
  await tx.workspaceMember.create({ data: { workspaceId: created.id, userId, role: "OWNER" } });
  return { workspace: created, upgrade: null };
}

/**
 * Users who signed up on the website without buying («شروع رایگان») get a free-plan workspace on their
 * first login, so they can create their building right away. Disabled with FREE_PLAN_ON_SIGNUP=false.
 */
export async function ensureFreeWorkspace(userId: string) {
  if (process.env.FREE_PLAN_ON_SIGNUP === "false") return;
  await prisma.$transaction(async (tx) => {
    const owned = await tx.workspace.count({ where: { ownerId: userId } });
    if (owned > 0) return;
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    const ws = await tx.workspace.create({ data: { name: `حساب ${user.name}`, ownerId: userId, members: { create: { userId, role: "OWNER" } } } });
    const limit = Number(process.env.FREE_PLAN_UNIT_LIMIT ?? 0);
    await tx.subscription.create({
      data: { workspaceId: ws.id, planId: "free", planCode: "free", status: "ACTIVE", paymentStatus: "NONE", startsAt: new Date(), expiresAt: null, unitLimit: limit > 0 ? limit : null, wpUserId: user.wpUserId },
    });
  });
}

function nextState(type: WebhookPayload["type"], d: SubscriptionData, current?: { status: SubscriptionStatus; paymentStatus: SubscriptionPaymentStatus }) {
  const fromWp = d.status ? STATUS_FROM_WP[d.status] : undefined;
  const pay = d.payment_status ? PAYMENT_FROM_WP[d.payment_status] : undefined;
  switch (type) {
    case "subscription.activated":
    case "subscription.renewed":
      return { status: fromWp && fromWp !== "CANCELLED" ? fromWp : ("ACTIVE" as const), paymentStatus: pay ?? ("PAID" as const) };
    case "subscription.plan_changed":
      return { status: fromWp ?? current?.status ?? "ACTIVE", paymentStatus: pay ?? current?.paymentStatus ?? "PAID" };
    case "subscription.cancelled":
      return { status: "CANCELLED" as const, paymentStatus: pay ?? current?.paymentStatus ?? "NONE" };
    case "subscription.expired":
      return { status: "EXPIRED" as const, paymentStatus: pay ?? current?.paymentStatus ?? "NONE" };
    case "subscription.suspended":
      return { status: "SUSPENDED" as const, paymentStatus: pay ?? current?.paymentStatus ?? "NONE" };
    case "payment.refunded":
      return { status: "SUSPENDED" as const, paymentStatus: "REFUNDED" as const };
  }
}

/**
 * Apply one subscription event. Returns "ignored" when the event is older than the last applied
 * event for the subscription (out-of-order delivery).
 */
export async function applySubscriptionEvent(tx: Tx, type: WebhookPayload["type"], d: SubscriptionData, occurredAt: Date, opts: { fromSync?: boolean } = {}) {
  const user = await upsertWpUser(tx, d);
  let sub = await tx.subscription.findUnique({ where: { wpSubscriptionId: d.subscription_id } });
  if (sub && sub.lastEventAt && occurredAt < sub.lastEventAt) {
    return { result: "ignored" as const, subscriptionId: sub.id, userId: user.id };
  }
  const state = nextState(type, d, sub ?? undefined);
  const plan = planFor(d.plan_id);
  const planCode = plan.code;
  const kind: BuildingKind = d.building_kind ? (d.building_kind === "commercial" ? "COMMERCIAL" : "RESIDENTIAL") : plan.kind;
  const common = {
    wpUserId: BigInt(d.wp_user_id),
    planId: d.plan_id,
    planCode,
    status: state.status,
    paymentStatus: state.paymentStatus,
    ...(d.start_date ? { startsAt: new Date(d.start_date) } : {}),
    ...(d.expires_at !== undefined ? { expiresAt: d.expires_at ? new Date(d.expires_at) : null } : {}),
    ...(d.units ? { unitLimit: d.units } : {}),
    ...(d.building_name ? { buildingName: d.building_name } : {}),
    lastEventAt: occurredAt,
    lastSyncedAt: new Date(),
  };
  if (sub) {
    // The product line can still change while the workspace has no building.
    const hasBuilding = (await tx.building.count({ where: { workspaceId: sub.workspaceId } })) > 0;
    sub = await tx.subscription.update({ where: { id: sub.id }, data: { ...common, ...(hasBuilding ? {} : { buildingKind: kind }) } });
  } else {
    const { workspace: ws, upgrade } = await workspaceForNewSubscription(tx, user.id, d.building_name ?? `حساب ${user.name}`, d.building_name, kind);
    sub = upgrade
      ? await tx.subscription.update({ where: { id: upgrade }, data: { ...common, buildingKind: kind, wpSubscriptionId: d.subscription_id } })
      : await tx.subscription.create({
          data: { ...common, buildingKind: kind, workspaceId: ws.id, wpSubscriptionId: d.subscription_id, startsAt: d.start_date ? new Date(d.start_date) : occurredAt },
        });
    if (d.building_name && ws.name.startsWith("حساب ")) await tx.workspace.update({ where: { id: ws.id }, data: { name: d.building_name } });
    // The building bought on the website is ready on first login.
    if (d.building_name && (await tx.building.count({ where: { workspaceId: ws.id } })) === 0) {
      await provisionBuilding(tx, ws.id, user.id, { name: d.building_name, kind, currencyUnit: "TOMAN" });
    }
  }
  void opts;
  return { result: "applied" as const, subscriptionId: sub.id, userId: user.id };
}

export async function getWorkspaceSubscription(workspaceId: string) {
  return prisma.subscription.findUnique({ where: { workspaceId }, include: { events: { orderBy: { receivedAt: "desc" }, take: 20 } } });
}
