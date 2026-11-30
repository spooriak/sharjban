import { buildingRoute } from "@/server/http/api";
import { syncWorkspace } from "@/server/integrations/wordpress/client";

export const POST = buildingRoute({ permission: "building.manage" }, async (_req, { ctx }) => syncWorkspace(ctx.building.workspaceId));
