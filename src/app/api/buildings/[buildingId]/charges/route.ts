import { buildingRoute, parseBody } from "@/server/http/api";
import { chargeSchema, createCharge, listCharges } from "@/server/services/charge.service";

export const GET = buildingRoute({}, async (req, { ctx }) => {
  const sp = req.nextUrl.searchParams;
  return { items: await listCharges(ctx, { from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined, q: sp.get("q") ?? undefined }) };
});
export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await createCharge(ctx, await parseBody(req, chargeSchema), ip) }));
