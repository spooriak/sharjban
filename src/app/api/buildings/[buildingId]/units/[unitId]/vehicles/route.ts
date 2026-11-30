import { buildingRoute, parseBody } from "@/server/http/api";
import { addVehicle, vehicleSchema } from "@/server/services/unit.service";

export const POST = buildingRoute({ write: "units.write" }, async (req, { ctx, params, ip }) => ({ item: await addVehicle(ctx, params.unitId, await parseBody(req, vehicleSchema), ip) }));
