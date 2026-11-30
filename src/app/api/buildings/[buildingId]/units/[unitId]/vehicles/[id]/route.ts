import { buildingRoute } from "@/server/http/api";
import { deleteVehicle } from "@/server/services/unit.service";

export const DELETE = buildingRoute({ write: "units.write" }, async (_req, { ctx, params, ip }) => deleteVehicle(ctx, params.unitId, params.id, ip));
