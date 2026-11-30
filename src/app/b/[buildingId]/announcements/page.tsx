import { Megaphone } from "lucide-react";
import { getBuildingContext, hasFeature } from "@/server/context";
import { listAnnouncements, listPolls } from "@/server/services/community.service";
import { PageHeader } from "@/components/shared/page-header";
import { toJsonSafe } from "@/server/json";
import { AnnouncementsView } from "./announcements-view";

export const metadata = { title: "اطلاع رسانی" };

export default async function AnnouncementsPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  const pollsEnabled = hasFeature(ctx, "polls");
  const [items, polls] = await Promise.all([listAnnouncements(ctx), pollsEnabled ? listPolls(ctx) : Promise.resolve([])]);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="اطلاع رسانی" icon={<Megaphone />} />
      <AnnouncementsView buildingId={buildingId} tab={sp.tab ?? "news"} items={toJsonSafe(items) as never} polls={toJsonSafe(polls) as never}
        canWrite={ctx.access.canWrite && ctx.permissions.has("announcements.write")} canVote={ctx.access.canWrite} pollsEnabled={pollsEnabled} />
    </div>
  );
}
