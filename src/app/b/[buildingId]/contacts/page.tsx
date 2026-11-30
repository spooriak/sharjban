import { notFound } from "next/navigation";
import { Phone } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { listContacts } from "@/server/services/community.service";
import { PageHeader } from "@/components/shared/page-header";
import { ContactsView } from "./contacts-view";

export const metadata = { title: "دفترچه تماس" };

export default async function ContactsPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ q?: string }> }) {
  const { buildingId } = await params;
  const { q } = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("contacts.manage")) notFound();
  const items = await listContacts(ctx, q);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="دفترچه تماس" icon={<Phone />} />
      <ContactsView buildingId={buildingId} canWrite={ctx.access.canWrite} items={items.map(({ id, name, phone, category, description }) => ({ id, name, phone, category, description }))} />
    </div>
  );
}
