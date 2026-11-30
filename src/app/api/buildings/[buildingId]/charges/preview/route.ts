import { buildingRoute, parseBody } from "@/server/http/api";
import { chargePreviewSchema, previewCharge } from "@/server/services/charge.service";

export const POST = buildingRoute({ permission: "finance.write" }, async (req, { ctx }) => previewCharge(ctx, await parseBody(req, chargePreviewSchema)));
