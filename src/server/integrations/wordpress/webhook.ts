import { prisma } from "@/server/db";
import type { InputJsonValue } from "@/generated/prisma/internal/prismaNamespace";
import { webhookSchema } from "./schemas";
import { applySubscriptionEvent } from "./subscriptions";

export type WebhookOutcome =
  | { status: 200; body: { ok: true; duplicate?: boolean; result?: string } }
  | { status: 422; body: { ok: false; error: string } }
  | { status: 500; body: { ok: false; error: string } };

/** Process an already signature-verified webhook body. Idempotent by event id. */
export async function processWebhook(rawBody: string): Promise<WebhookOutcome> {
  let parsed;
  try {
    parsed = webhookSchema.safeParse(JSON.parse(rawBody));
  } catch {
    return { status: 422, body: { ok: false, error: "invalid_json" } };
  }
  if (!parsed.success) return { status: 422, body: { ok: false, error: "invalid_payload" } };
  const evt = parsed.data;

  // Idempotency: the unique event_id makes a redelivery a no-op.
  const existing = await prisma.subscriptionEvent.findUnique({ where: { eventId: evt.id } });
  if (existing && existing.status !== "FAILED") return { status: 200, body: { ok: true, duplicate: true } };

  const record =
    existing ??
    (await prisma.subscriptionEvent
      .create({
        data: {
          eventId: evt.id,
          type: evt.type,
          wpUserId: BigInt(evt.data.wp_user_id),
          occurredAt: new Date(evt.occurred_at),
          payload: evt as unknown as InputJsonValue,
        },
      })
      .catch((e: { code?: string }) => {
        if (e.code === "P2002") return null; // concurrent duplicate delivery
        throw e;
      }));
  if (!record) return { status: 200, body: { ok: true, duplicate: true } };

  try {
    const r = await prisma.$transaction(async (tx) => {
      const applied = await applySubscriptionEvent(tx, evt.type, evt.data, new Date(evt.occurred_at));
      await tx.subscriptionEvent.update({
        where: { id: record.id },
        data: { status: applied.result === "ignored" ? "IGNORED" : "PROCESSED", subscriptionId: applied.subscriptionId, processedAt: new Date(), error: applied.result === "ignored" ? "stale_event" : null },
      });
      return applied;
    });
    return { status: 200, body: { ok: true, result: r.result } };
  } catch (e) {
    const message = (e as Error).message?.slice(0, 500) ?? "error";
    await prisma.subscriptionEvent.update({ where: { id: record.id }, data: { status: "FAILED", error: message } });
    console.error("[wordpress] webhook processing failed for event", evt.id);
    return { status: 500, body: { ok: false, error: "processing_failed" } };
  }
}
