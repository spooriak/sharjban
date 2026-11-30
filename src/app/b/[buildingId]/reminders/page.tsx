import { notFound } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { listReminders } from "@/server/services/community.service";
import { PageHeader } from "@/components/shared/page-header";
import { dateToIso } from "@/lib/jalali";
import { RemindersView } from "./reminders-view";

export const metadata = { title: "یادآوری" };

export default async function RemindersPage({ params }: { params: Promise<{ buildingId: string }> }) {
  const { buildingId } = await params;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("reminders.manage")) notFound();
  const items = await listReminders(ctx);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="یادآوری" icon={<CalendarClock />} />
      <RemindersView buildingId={buildingId} canWrite={ctx.access.canWrite} items={items.map((r) => ({ id: r.id, title: r.title, date: dateToIso(r.date), description: r.description, isDone: r.isDone }))} />
    </div>
  );
}
