import { z } from "zod";
import { buildingRoute, parseBody } from "@/server/http/api";
import { deletePoll, vote } from "@/server/services/community.service";
import { requireWrite } from "@/server/context";
import { AppError } from "@/server/errors";
import { zId } from "@/lib/validation";

/** Vote (any member, write access required). */
export const POST = buildingRoute({ feature: "polls" }, async (req, { ctx, params }) => {
  if (!ctx.access.canWrite) throw new AppError("SUBSCRIPTION_READ_ONLY");
  const { optionId } = await parseBody(req, z.object({ optionId: zId }));
  await vote(ctx, params.id, optionId);
  return { ok: true };
});
export const DELETE = buildingRoute({ feature: "polls" }, async (_req, { ctx, params, ip }) => {
  requireWrite(ctx, "announcements.write");
  return deletePoll(ctx, params.id, ip);
});
