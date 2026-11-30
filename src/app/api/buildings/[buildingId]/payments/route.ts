import { buildingRoute, parseBody } from "@/server/http/api";
import { createPayment, listPayments, paymentSchema } from "@/server/services/payment.service";

export const GET = buildingRoute({}, async (req, { ctx }) => {
  const sp = req.nextUrl.searchParams;
  return { items: await listPayments(ctx, { from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined, q: sp.get("q") ?? undefined, unitId: sp.get("unitId") ?? undefined }) };
});
export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, ip }) => ({ item: await createPayment(ctx, await parseBody(req, paymentSchema), ip) }));
