import { buildingRoute } from "@/server/http/api";
import { deleteAttachment } from "@/server/services/attachment.service";

export const DELETE = buildingRoute({ write: "finance.write" }, async (_req, { ctx, params, ip }) => deleteAttachment(ctx, params.id, ip));
