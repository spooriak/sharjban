import { buildingRoute, parseBody } from "@/server/http/api";
import { createPayout, payoutSchema } from "@/server/services/fund.service";

export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await createPayout(ctx, await parseBody(req, payoutSchema), ip) }));
