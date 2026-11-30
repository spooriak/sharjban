import { z } from "zod";
import { buildingRoute, parseBody } from "@/server/http/api";
import { announcementSchema, deleteAnnouncement, moveAnnouncement, saveAnnouncement } from "@/server/services/community.service";

export const PUT = buildingRoute({ write: "announcements.write" }, async (req, { ctx, params, ip }) => ({ item: await saveAnnouncement(ctx, params.id, await parseBody(req, announcementSchema), ip) }));
export const PATCH = buildingRoute({ write: "announcements.write" }, async (req, { ctx, params }) => moveAnnouncement(ctx, params.id, (await parseBody(req, z.object({ direction: z.enum(["up", "down"]) }))).direction));
export const DELETE = buildingRoute({ write: "announcements.write" }, async (_req, { ctx, params, ip }) => deleteAnnouncement(ctx, params.id, ip));
