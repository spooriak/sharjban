import { buildingRoute, parseBody } from "@/server/http/api";
import { getUnit, removeUnit, unitSchema, updateUnit } from "@/server/services/unit.service";

export const GET = buildingRoute({}, async (_req, { ctx, params }) => ({ item: await getUnit(ctx, params.unitId) }));
export const PUT = buildingRoute({ write: "units.write" }, async (req, { ctx, params, ip }) => ({ item: await updateUnit(ctx, params.unitId, await parseBody(req, unitSchema), ip) }));
export const DELETE = buildingRoute({ write: "units.write" }, async (_req, { ctx, params, ip }) => removeUnit(ctx, params.unitId, ip));
