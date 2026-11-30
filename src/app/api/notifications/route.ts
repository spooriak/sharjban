import { z } from "zod";
import { userRoute, parseBody } from "@/server/http/api";
import { deleteNotifications, listNotifications, markRead, unreadCount } from "@/server/services/misc.service";

export const GET = userRoute({}, async (req, { user }) => {
  const take = Math.min(Number(req.nextUrl.searchParams.get("take") ?? 50) || 50, 200);
  const [items, unread] = await Promise.all([listNotifications(user, take), unreadCount(user)]);
  return { items, unread };
});

const idSchema = z.object({ id: z.string().max(64).optional() });

/** Mark one (id) or all notifications as read. */
export const PATCH = userRoute({}, async (req, { user }) => {
  const { id } = await parseBody(req, idSchema);
  await markRead(user, id);
  return { ok: true };
});

/** Delete one (id) or all notifications. */
export const DELETE = userRoute({}, async (req, { user }) => {
  const { id } = await parseBody(req, idSchema);
  await deleteNotifications(user, id);
  return { ok: true };
});
