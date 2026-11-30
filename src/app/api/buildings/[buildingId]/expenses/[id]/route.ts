import { buildingRoute, parseBody } from "@/server/http/api";
import { updateExpense, voidExpense, expenseSchema } from "@/server/services/expense.service";
import { voidSchema } from "@/server/services/charge.service";

export const PUT = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await updateExpense(ctx, params.id, await parseBody(req, expenseSchema), ip) }));
export const DELETE = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await voidExpense(ctx, params.id, (await parseBody(req, voidSchema)).reason, ip) }));
