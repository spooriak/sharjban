import { buildingRoute, parseBody } from "@/server/http/api";
import { archiveFund, fundSchema, fundTransactions, saveFund } from "@/server/services/fund.service";

export const GET = buildingRoute({ permission: "finance.read" }, async (req, { ctx, params }) => {
  const sp = req.nextUrl.searchParams;
  return fundTransactions(ctx, params.id, sp.get("from") ?? undefined, sp.get("to") ?? undefined);
});
export const PUT = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await saveFund(ctx, params.id, await parseBody(req, fundSchema), ip) }));
export const DELETE = buildingRoute({ write: "finance.write" }, async (_req, { ctx, params, ip }) => ({ item: await archiveFund(ctx, params.id, ip) }));
