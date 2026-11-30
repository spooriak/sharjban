import { buildingRoute, parseBody } from "@/server/http/api";
import { commonAreaSchema, saveCommonArea } from "@/server/services/misc.service";

export const POST = buildingRoute({ write: "reservations.review", feature: "commonAreas" }, async (req, { ctx }) => ({ item: await saveCommonArea(ctx, null, await parseBody(req, commonAreaSchema)) }));
