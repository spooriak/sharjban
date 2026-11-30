import { buildingRoute, parseBody } from "@/server/http/api";
import { blockSchema, saveBlock } from "@/server/services/fund.service";

export const POST = buildingRoute({ write: "building.manage" }, async (req, { ctx, ip }) => ({ item: await saveBlock(ctx, null, await parseBody(req, blockSchema), ip) }));
