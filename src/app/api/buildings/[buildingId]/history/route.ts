import { buildingRoute } from "@/server/http/api";
import { entityHistory } from "@/server/services/community.service";

export const GET = buildingRoute({ permission: "audit.read", feature: "history" }, async (req, { ctx }) => {
  const sp = req.nextUrl.searchParams;
  return { items: await entityHistory(ctx, (sp.get("type") ?? "").slice(0, 40), (sp.get("id") ?? "").slice(0, 64)) };
});
