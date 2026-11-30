import { buildingRoute, parseBody } from "@/server/http/api";
import { categorySchema, saveCategory } from "@/server/services/fund.service";

export const POST = buildingRoute({ write: "building.manage" }, async (req, { ctx, ip }) => ({ item: await saveCategory(ctx, null, await parseBody(req, categorySchema), ip) }));
