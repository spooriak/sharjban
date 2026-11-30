import { buildingRoute, parseBody } from "@/server/http/api";
import { requestReservation, reservationSchema } from "@/server/services/misc.service";

export const POST = buildingRoute({ write: "reservations.request", feature: "commonAreas" }, async (req, { ctx, ip }) => ({ item: await requestReservation(ctx, await parseBody(req, reservationSchema), ip) }));
