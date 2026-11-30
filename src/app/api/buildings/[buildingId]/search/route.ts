import { buildingRoute } from "@/server/http/api";
import { searchBuilding } from "@/server/services/lookup.service";

export const GET = buildingRoute({ permission: "units.read" }, async (req, { ctx }) => ({ hits: await searchBuilding(ctx, req.nextUrl.searchParams.get("q") ?? "") }));
