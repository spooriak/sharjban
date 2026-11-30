import { buildingRoute, parseBody } from "@/server/http/api";
import { categorySchema, removeCategory, saveCategory } from "@/server/services/fund.service";

export const PUT = buildingRoute({ write: "building.manage" }, async (req, { ctx, params, ip }) => ({ item: await saveCategory(ctx, params.id, await parseBody(req, categorySchema), ip) }));
export const DELETE = buildingRoute({ write: "building.manage" }, async (_req, { ctx, params, ip }) => removeCategory(ctx, params.id, ip));
