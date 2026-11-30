import { z } from "zod";
import { buildingRoute, parseBody } from "@/server/http/api";
import { generateDueCharges } from "@/server/services/charge.service";
import { zIsoDate } from "@/lib/validation";
import { todayIso } from "@/lib/jalali";

export const POST = buildingRoute({ write: "finance.write", feature: "recurringCharges" }, async (req, { ctx, ip }) => {
  const { until } = await parseBody(req, z.object({ until: zIsoDate.optional() }));
  return generateDueCharges(ctx, until ?? todayIso(), ip);
});
