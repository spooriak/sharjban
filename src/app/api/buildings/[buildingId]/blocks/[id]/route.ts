import { buildingRoute, parseBody } from "@/server/http/api";
import { blockSchema, removeBlock, saveBlock } from "@/server/services/fund.service";

export const PUT = buildingRoute({ write: "building.manage" }, async (req, { ctx, params, ip }) => ({ item: await saveBlock(ctx, params.id, await parseBody(req, blockSchema), ip) }));
export const DELETE = buildingRoute({ write: "building.manage" }, async (_req, { ctx, params, ip }) => removeBlock(ctx, params.id, ip));
