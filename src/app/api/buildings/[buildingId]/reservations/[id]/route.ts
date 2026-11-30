import { buildingRoute, parseBody } from "@/server/http/api";
import { reservationReviewSchema, reviewReservation } from "@/server/services/misc.service";
import { AppError } from "@/server/errors";

export const PUT = buildingRoute({ feature: "commonAreas" }, async (req, { ctx, params, ip }) => {
  if (!ctx.access.canWrite) throw new AppError("SUBSCRIPTION_READ_ONLY");
  return { item: await reviewReservation(ctx, params.id, (await parseBody(req, reservationReviewSchema)).status, ip) };
});
