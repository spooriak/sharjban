import { buildingRoute, parseBody } from "@/server/http/api";
import { deleteReminder, saveReminder, reminderSchema } from "@/server/services/community.service";

export const PUT = buildingRoute({ write: "reminders.manage" }, async (req, { ctx, params }) => ({ item: await saveReminder(ctx, params.id, await parseBody(req, reminderSchema)) }));
export const DELETE = buildingRoute({ write: "reminders.manage" }, async (_req, { ctx, params }) => deleteReminder(ctx, params.id));
