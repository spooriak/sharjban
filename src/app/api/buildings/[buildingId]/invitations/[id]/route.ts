import { buildingRoute } from "@/server/http/api";
import { revokeInvitation } from "@/server/services/member.service";

export const DELETE = buildingRoute({ write: "building.manage" }, async (_req, { ctx, params }) => revokeInvitation(ctx, params.id));
