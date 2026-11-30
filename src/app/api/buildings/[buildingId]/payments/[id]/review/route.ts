import { buildingRoute, parseBody } from "@/server/http/api";
import { reviewPayment, reviewSchema } from "@/server/services/payment.service";

export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx, params, ip }) => ({ item: await reviewPayment(ctx, params.id, await parseBody(req, reviewSchema), ip) }));
