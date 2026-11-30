import { buildingRoute, parseBody } from "@/server/http/api";
import { createUnit, unitSchema, unitsWithBalances } from "@/server/services/unit.service";

export const GET = buildingRoute({ permission: "units.read" }, async (_req, { ctx }) => ({ items: await unitsWithBalances(ctx) }));
export const POST = buildingRoute({ write: "units.write" }, async (req, { ctx, ip }) => ({ item: await createUnit(ctx, await parseBody(req, unitSchema), ip) }));
