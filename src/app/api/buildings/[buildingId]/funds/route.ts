import { buildingRoute, parseBody } from "@/server/http/api";
import { fundSchema, listFunds, saveFund } from "@/server/services/fund.service";

export const GET = buildingRoute({ permission: "finance.read" }, async (_req, { ctx }) => ({ items: await listFunds(ctx) }));
export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await saveFund(ctx, null, await parseBody(req, fundSchema), ip) }));
