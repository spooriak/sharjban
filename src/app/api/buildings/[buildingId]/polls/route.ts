import { buildingRoute, parseBody } from "@/server/http/api";
import { createPoll, listPolls, pollSchema } from "@/server/services/community.service";

export const GET = buildingRoute({ feature: "polls" }, async (_req, { ctx }) => ({ items: await listPolls(ctx) }));
export const POST = buildingRoute({ write: "announcements.write", feature: "polls" }, async (req, { ctx, ip }) => ({ item: await createPoll(ctx, await parseBody(req, pollSchema), ip) }));
