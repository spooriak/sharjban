import { userRoute, parseBody } from "@/server/http/api";
import { createBuilding, createBuildingSchema, listUserBuildings } from "@/server/services/building.service";

export const GET = userRoute({}, async (_req, { user }) => ({ items: await listUserBuildings(user) }));

export const POST = userRoute({ rateLimit: { key: "building-create", limit: 10, windowMs: 3_600_000 } }, async (req, { user }) => {
  const input = await parseBody(req, createBuildingSchema);
  const b = await createBuilding(user, input);
  return { id: b.id };
});
