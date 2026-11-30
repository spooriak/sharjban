import { buildingRoute, parseBody } from "@/server/http/api";
import { openingBalanceSchema, setUnitOpeningBalance } from "@/server/services/unit.service";

export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await setUnitOpeningBalance(ctx, params.unitId, await parseBody(req, openingBalanceSchema), ip) }));
