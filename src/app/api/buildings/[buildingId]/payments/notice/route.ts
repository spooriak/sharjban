import { buildingRoute, parseBody } from "@/server/http/api";
import { paymentNoticeSchema, submitNotice } from "@/server/services/payment.service";

export const POST = buildingRoute({ write: "payment.notice" }, async (req, { ctx, ip }) => ({ item: await submitNotice(ctx, await parseBody(req, paymentNoticeSchema), ip) }));
