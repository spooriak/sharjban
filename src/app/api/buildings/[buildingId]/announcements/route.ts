import { buildingRoute, parseBody } from "@/server/http/api";
import { announcementSchema, listAnnouncements, saveAnnouncement } from "@/server/services/community.service";

export const GET = buildingRoute({}, async (_req, { ctx }) => ({ items: await listAnnouncements(ctx) }));
export const POST = buildingRoute({ write: "announcements.write" }, async (req, { ctx, ip }) => ({ item: await saveAnnouncement(ctx, null, await parseBody(req, announcementSchema), ip) }));
