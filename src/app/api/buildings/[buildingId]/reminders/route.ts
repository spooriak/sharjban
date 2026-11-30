import { buildingRoute, parseBody } from "@/server/http/api";
import { listReminders, saveReminder, reminderSchema } from "@/server/services/community.service";

export const GET = buildingRoute({ permission: "reminders.manage" }, async (req, { ctx }) => ({ items: await listReminders(ctx, req.nextUrl.searchParams.get("q") ?? undefined) }));
export const POST = buildingRoute({ write: "reminders.manage" }, async (req, { ctx }) => ({ item: await saveReminder(ctx, null, await parseBody(req, reminderSchema)) }));
