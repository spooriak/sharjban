import { buildingRoute, parseBody } from "@/server/http/api";
import { bulkInviteSchema, inviteContacts } from "@/server/services/member.service";

export const POST = buildingRoute({ write: "building.manage" }, async (req, { ctx, ip }) => inviteContacts(ctx, (await parseBody(req, bulkInviteSchema)).contactIds, ip));
