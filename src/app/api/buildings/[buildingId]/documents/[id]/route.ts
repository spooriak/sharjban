import { buildingRoute } from "@/server/http/api";
import { deleteDocument } from "@/server/services/community.service";

export const DELETE = buildingRoute({ write: "documents.write", feature: "documents" }, async (_req, { ctx, params, ip }) => deleteDocument(ctx, params.id, ip));
