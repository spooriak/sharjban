import { z } from "zod";
import { buildingRoute, parseBody } from "@/server/http/api";
import { postPenalties, previewPenalties } from "@/server/services/charge.service";
import { zIsoDate } from "@/lib/validation";
import { requireWrite } from "@/server/context";

export const POST = buildingRoute({ permission: "finance.write", feature: "penalties" }, async (req, { ctx, ip }) => {
  const { asOf, commit } = await parseBody(req, z.object({ asOf: zIsoDate, commit: z.boolean().default(false) }));
  if (!commit) return previewPenalties(ctx, asOf);
  requireWrite(ctx, "finance.write");
  return postPenalties(ctx, asOf, ip);
});
