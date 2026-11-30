import { buildingRoute, parseBody } from "@/server/http/api";
import { updateIncome, voidIncome, incomeSchema } from "@/server/services/expense.service";
import { voidSchema } from "@/server/services/charge.service";

export const PUT = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await updateIncome(ctx, params.id, await parseBody(req, incomeSchema), ip) }));
export const DELETE = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await voidIncome(ctx, params.id, (await parseBody(req, voidSchema)).reason, ip) }));
