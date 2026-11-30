import { buildingRoute, parseBody } from "@/server/http/api";
import { getPayment, paymentSchema, updatePayment, voidPayment } from "@/server/services/payment.service";
import { voidSchema } from "@/server/services/charge.service";

export const GET = buildingRoute({}, async (_req, { ctx, params }) => ({ item: await getPayment(ctx, params.id) }));
export const PUT = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await updatePayment(ctx, params.id, await parseBody(req, paymentSchema), ip) }));
export const DELETE = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await voidPayment(ctx, params.id, (await parseBody(req, voidSchema)).reason, ip) }));
