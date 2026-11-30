import { buildingRoute, parseBody } from "@/server/http/api";
import { createTransfer, transferSchema } from "@/server/services/fund.service";

export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await createTransfer(ctx, await parseBody(req, transferSchema), ip) }));
