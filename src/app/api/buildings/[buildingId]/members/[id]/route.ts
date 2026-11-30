import { buildingRoute, parseBody } from "@/server/http/api";
import { memberUpdateSchema, updateMember } from "@/server/services/member.service";

export const PUT = buildingRoute({ write: "building.manage", feature: "members" }, async (req, { ctx, params, ip }) => ({ item: await updateMember(ctx, params.id, await parseBody(req, memberUpdateSchema), ip) }));
