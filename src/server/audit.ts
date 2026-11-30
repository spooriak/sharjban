import type { Tx } from "@/server/db";
import { toJsonSafe } from "@/server/json";
import type { BuildingContext } from "@/server/context";
import type { InputJsonValue } from "@/generated/prisma/internal/prismaNamespace";

export interface AuditInput {
  action: string; // e.g. "charge.create"
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}

export async function audit(tx: Tx, ctx: Pick<BuildingContext, "user" | "building"> | { user: { id: string } | null; building: { id: string } | null }, input: AuditInput, ip?: string | null) {
  await tx.auditLog.create({
    data: {
      buildingId: ctx.building?.id ?? null,
      actorId: ctx.user?.id ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      before: input.before === undefined ? undefined : (toJsonSafe(input.before) as InputJsonValue),
      after: input.after === undefined ? undefined : (toJsonSafe(input.after) as InputJsonValue),
      ip: ip ?? null,
    },
  });
}
