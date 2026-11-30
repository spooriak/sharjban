import type { SubscriptionStatus } from "@/generated/prisma/enums";

export interface SubscriptionLike {
  status: SubscriptionStatus;
  expiresAt: Date | null;
  planCode: string;
}

export interface AccessDecision {
  canRead: boolean;
  canWrite: boolean;
  /** Persian explanation when write access is denied. */
  reason: string | null;
  daysRemaining: number | null;
  effectiveStatus: SubscriptionStatus | "NONE";
}

/**
 * Server-side subscription policy. Expired/cancelled/suspended subscriptions keep read access
 * but lose write access. Data is never deleted.
 */
export function evaluateAccess(sub: SubscriptionLike | null, now: Date = new Date()): AccessDecision {
  if (!sub) {
    return { canRead: true, canWrite: false, reason: "برای این حساب اشتراکی ثبت نشده است.", daysRemaining: null, effectiveStatus: "NONE" };
  }
  const daysRemaining = sub.expiresAt ? Math.ceil((sub.expiresAt.getTime() - now.getTime()) / 86_400_000) : null;
  const notExpired = !sub.expiresAt || sub.expiresAt.getTime() > now.getTime();

  switch (sub.status) {
    case "ACTIVE":
    case "TRIAL":
    case "CANCELLED": // cancelled at period end: keeps access until expiry
      if (notExpired && (sub.status !== "CANCELLED" || sub.expiresAt)) {
        return { canRead: true, canWrite: true, reason: null, daysRemaining, effectiveStatus: sub.status };
      }
      return {
        canRead: true,
        canWrite: false,
        reason: sub.status === "CANCELLED" ? "اشتراک شما لغو شده است." : "اعتبار اشتراک شما به پایان رسیده است.",
        daysRemaining,
        effectiveStatus: sub.status === "CANCELLED" ? "CANCELLED" : "EXPIRED",
      };
    case "EXPIRED":
      return { canRead: true, canWrite: false, reason: "اعتبار اشتراک شما به پایان رسیده است.", daysRemaining, effectiveStatus: "EXPIRED" };
    case "SUSPENDED":
      return { canRead: true, canWrite: false, reason: "اشتراک شما معلق شده است.", daysRemaining, effectiveStatus: "SUSPENDED" };
  }
}
