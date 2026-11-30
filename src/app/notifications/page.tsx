import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { listNotifications } from "@/server/services/misc.service";
import { NotificationsView } from "./notifications-view";

export const metadata = { title: "اعلانات" };

export default async function NotificationsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/notifications");
  const items = await listNotifications(user, 200);
  return <NotificationsView items={items.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, readAt: n.readAt?.toISOString() ?? null, createdAt: n.createdAt.toISOString(), buildingName: n.building?.name ?? null }))} />;
}
