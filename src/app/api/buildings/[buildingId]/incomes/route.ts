import { buildingRoute, parseBody } from "@/server/http/api";
import { createIncome, listIncomes, incomeSchema } from "@/server/services/expense.service";
import { requirePermission } from "@/server/context";

export const GET = buildingRoute({}, async (req, { ctx }) => {
  requirePermission(ctx, "finance.read");
  const sp = req.nextUrl.searchParams;
  return { items: await listIncomes(ctx, { from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined, q: sp.get("q") ?? undefined }) };
});
export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await createIncome(ctx, await parseBody(req, incomeSchema), ip) }));
