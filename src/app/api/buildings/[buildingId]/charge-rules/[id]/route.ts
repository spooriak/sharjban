import { buildingRoute, parseBody } from "@/server/http/api";
import { chargeRuleSchema, deleteRule, saveRule } from "@/server/services/charge.service";

export const PUT = buildingRoute({ write: "finance.write", feature: "recurringCharges" }, async (req, { ctx, params, ip }) => ({ item: await saveRule(ctx, params.id, await parseBody(req, chargeRuleSchema), ip) }));
export const DELETE = buildingRoute({ write: "finance.write" }, async (_req, { ctx, params, ip }) => deleteRule(ctx, params.id, ip));
