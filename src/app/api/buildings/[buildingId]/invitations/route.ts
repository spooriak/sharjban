import { buildingRoute, parseBody } from "@/server/http/api";
import { createInvitation, invitationSchema } from "@/server/services/member.service";

export const POST = buildingRoute({ write: "building.manage" }, async (req, { ctx, ip }) => {
  const r = await createInvitation(ctx, await parseBody(req, invitationSchema), ip);
  return { link: r.link, smsSent: r.smsSent };
});
