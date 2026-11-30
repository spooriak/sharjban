import { buildingRoute, parseBody } from "@/server/http/api";
import { updateBuilding, updateBuildingSchema } from "@/server/services/building.service";

export const PUT = buildingRoute({ write: "building.manage" }, async (req, { ctx, ip }) => ({ item: await updateBuilding(ctx, await parseBody(req, updateBuildingSchema), ip) }));
