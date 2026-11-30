import { z } from "zod";

export const EVENT_TYPES = [
  "subscription.activated",
  "subscription.renewed",
  "subscription.plan_changed",
  "subscription.cancelled",
  "subscription.expired",
  "subscription.suspended",
  "payment.refunded",
] as const;

const wpStatus = z.enum(["active", "trial", "pending-cancel", "cancelled", "expired", "on-hold", "suspended", "pending"]);

export const subscriptionDataSchema = z.object({
  wp_user_id: z.coerce.number().int().positive(),
  email: z.string().email().max(200).optional().nullable(),
  display_name: z.string().trim().min(1).max(150).optional().nullable(),
  mobile: z.string().max(20).optional().nullable(),
  subscription_id: z.coerce.string().min(1).max(64),
  plan_id: z.coerce.string().min(1).max(64),
  plan_name: z.string().max(150).optional().nullable(),
  status: wpStatus.optional().nullable(),
  start_date: z.iso.datetime({ offset: true }).optional().nullable(),
  expires_at: z.iso.datetime({ offset: true }).optional().nullable(),
  payment_status: z.enum(["paid", "pending", "failed", "refunded", "none"]).optional().nullable(),
  /** Building name entered at checkout (per-building subscriptions). */
  building_name: z.string().trim().min(1).max(150).optional().nullable(),
  /** Product line of the purchased plan; overrides the plan-id convention when sent. */
  building_kind: z.enum(["residential", "commercial"]).optional().nullable(),
  /** Purchased number of units (unit cap). */
  units: z.coerce.number().int().min(1).max(100000).optional().nullable(),
});

export const webhookSchema = z.object({
  id: z.string().min(8).max(100),
  type: z.enum(EVENT_TYPES),
  occurred_at: z.iso.datetime({ offset: true }),
  data: subscriptionDataSchema,
});

export type WebhookPayload = z.infer<typeof webhookSchema>;
export type SubscriptionData = z.infer<typeof subscriptionDataSchema>;

export const ssoRequestSchema = z.object({
  wp_user_id: z.coerce.number().int().positive(),
  email: z.string().email().max(200).optional().nullable(),
  display_name: z.string().trim().min(1).max(150).optional().nullable(),
  redirect: z.string().max(300).optional().nullable(),
});
