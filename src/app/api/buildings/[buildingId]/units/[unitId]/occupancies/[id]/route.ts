import { buildingRoute, parseBody } from "@/server/http/api";
import { deleteOccupancy, occupancySchema, updateOccupancy } from "@/server/services/unit.service";

export const PUT = buildingRoute({ write: "units.write" }, async (req, { ctx, params, ip }) => ({ item: await updateOccupancy(ctx, params.unitId, params.id, await parseBody(req, occupancySchema), ip) }));
export const DELETE = buildingRoute({ write: "units.write" }, async (_req, { ctx, params, ip }) => deleteOccupancy(ctx, params.unitId, params.id, ip));
