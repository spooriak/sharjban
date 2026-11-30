import { KeyRound } from "lucide-react";
import { getBuildingContext, hasFeature } from "@/server/context";
import { listCommonAreas, listReservations } from "@/server/services/misc.service";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { CommonAreasView } from "./common-areas-view";

export const metadata = { title: "مدیریت مشاعات" };

function reservationWindow() {
  const now = new Date().getTime();
  return { from: new Date(now - 60 * 86_400_000), to: new Date(now + 180 * 86_400_000) };
}

export default async function CommonAreasPage({ params }: { params: Promise<{ buildingId: string }> }) {
  const { buildingId } = await params;
  const ctx = await getBuildingContext(buildingId);
  const enabled = hasFeature(ctx, "commonAreas");
  if (!enabled) {
    return (<div><PageHeader title="مدیریت مشاعات" icon={<KeyRound />} /><Card className="p-8 text-center text-warning">پلن شما قابلیت استفاده از این ویژگی را ندارد.</Card></div>);
  }
  const { from, to } = reservationWindow();
  const [areas, reservations] = await Promise.all([listCommonAreas(ctx), listReservations(ctx, from, to)]);
  return (
    <div>
      <PageHeader title="مدیریت مشاعات" icon={<KeyRound />} subtitle="رزرو فضاهای مشاع ساختمان (سالن اجتماعات، باشگاه و …)" />
      <CommonAreasView buildingId={buildingId} canReview={ctx.access.canWrite && ctx.permissions.has("reservations.review")} canRequest={ctx.access.canWrite && ctx.permissions.has("reservations.request")} userId={ctx.user.id}
        areas={areas.map((a) => ({ id: a.id, name: a.name, description: a.description, isActive: a.isActive }))}
        reservations={reservations.map((r) => ({ id: r.id, area: r.commonArea.name, unit: r.unit?.number ?? null, startsAt: r.startsAt.toISOString(), endsAt: r.endsAt.toISOString(), note: r.note, status: r.status, mine: r.requestedById === ctx.user.id }))} />
    </div>
  );
}
