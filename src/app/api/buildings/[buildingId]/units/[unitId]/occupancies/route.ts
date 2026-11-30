import { buildingRoute, parseBody } from "@/server/http/api";
import { addOccupancy, occupancySchema } from "@/server/services/unit.service";

export const POST = buildingRoute({ write: "units.write" }, async (req, { ctx, params, ip }) => ({ item: await addOccupancy(ctx, params.unitId, await parseBody(req, occupancySchema), ip) }));
