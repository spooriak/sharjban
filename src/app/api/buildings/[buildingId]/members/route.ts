import { buildingRoute } from "@/server/http/api";
import { listMembers } from "@/server/services/member.service";

export const GET = buildingRoute({ permission: "building.manage" }, async (_req, { ctx }) => listMembers(ctx));
