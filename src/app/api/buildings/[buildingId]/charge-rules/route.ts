import { buildingRoute, parseBody } from "@/server/http/api";
import { chargeRuleSchema, listRules, saveRule } from "@/server/services/charge.service";

export const GET = buildingRoute({ permission: "finance.read" }, async (_req, { ctx }) => ({ items: await listRules(ctx) }));
export const POST = buildingRoute({ write: "finance.write", feature: "recurringCharges" }, async (req, { ctx, ip }) => ({ item: await saveRule(ctx, null, await parseBody(req, chargeRuleSchema), ip) }));
