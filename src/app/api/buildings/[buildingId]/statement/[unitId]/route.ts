import { buildingRoute } from "@/server/http/api";
import { openChargeItems, unitLedger, unitSettlement } from "@/server/services/statement.service";

export const GET = buildingRoute({}, async (req, { ctx, params }) => {
  const sp = req.nextUrl.searchParams;
  if (sp.get("view") === "open") return { items: await openChargeItems(ctx, params.unitId) };
  if (sp.get("view") === "settlement") return unitSettlement(ctx, params.unitId);
  return unitLedger(ctx, params.unitId, sp.get("from") ?? undefined, sp.get("to") ?? undefined);
});
