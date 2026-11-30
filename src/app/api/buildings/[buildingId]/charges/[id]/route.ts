import { buildingRoute, parseBody } from "@/server/http/api";
import { chargeSchema, getCharge, updateCharge, voidCharge, voidSchema } from "@/server/services/charge.service";
import { requirePermission } from "@/server/context";

export const GET = buildingRoute({}, async (_req, { ctx, params }) => {
  requirePermission(ctx, "finance.read");
  return { item: await getCharge(ctx, params.id) };
});
export const PUT = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await updateCharge(ctx, params.id, await parseBody(req, chargeSchema), ip) }));
export const DELETE = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await voidCharge(ctx, params.id, (await parseBody(req, voidSchema)).reason, ip) }));
