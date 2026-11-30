import { buildingRoute, parseBody } from "@/server/http/api";
import { voidSimpleDoc } from "@/server/services/fund.service";
import { voidSchema } from "@/server/services/charge.service";

export const DELETE = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await voidSimpleDoc(ctx, "ADJUSTMENT", params.id, (await parseBody(req, voidSchema)).reason, ip) }));
