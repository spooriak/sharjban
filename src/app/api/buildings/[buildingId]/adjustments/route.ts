import { buildingRoute, parseBody } from "@/server/http/api";
import { createAdjustment, adjustmentSchema } from "@/server/services/fund.service";

export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await createAdjustment(ctx, await parseBody(req, adjustmentSchema), ip) }));
