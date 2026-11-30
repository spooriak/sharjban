import { buildingRoute, parseBody } from "@/server/http/api";
import { createExpense, listExpenses, expenseSchema } from "@/server/services/expense.service";
import { requirePermission } from "@/server/context";

export const GET = buildingRoute({}, async (req, { ctx }) => {
  if (!ctx.building.residentsCanViewExpenses) requirePermission(ctx, "finance.read");
  const sp = req.nextUrl.searchParams;
  return { items: await listExpenses(ctx, { from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined, q: sp.get("q") ?? undefined }) };
});
export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await createExpense(ctx, await parseBody(req, expenseSchema), ip) }));
