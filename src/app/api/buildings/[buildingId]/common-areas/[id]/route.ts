import { buildingRoute, parseBody } from "@/server/http/api";
import { commonAreaSchema, saveCommonArea } from "@/server/services/misc.service";

export const PUT = buildingRoute({ write: "reservations.review", feature: "commonAreas" }, async (req, { ctx, params }) => ({ item: await saveCommonArea(ctx, params.id, await parseBody(req, commonAreaSchema)) }));
