import { termsFor } from "@/lib/terms";
import { FolderOpen } from "lucide-react";
import { getBuildingContext, hasFeature } from "@/server/context";
import { listDocuments } from "@/server/services/community.service";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { DocumentsView } from "./documents-view";

export const metadata = { title: "اسناد ساختمان" };

export default async function DocumentsPage({ params }: { params: Promise<{ buildingId: string }> }) {
  const { buildingId } = await params;
  const ctx = await getBuildingContext(buildingId);
  const enabled = hasFeature(ctx, "documents");
  const docs = enabled ? await listDocuments(ctx) : [];
  return (
    <div>
      <PageHeader title={`اسناد ${termsFor(ctx.building.kind).building}`} icon={<FolderOpen />} subtitle="در این بخش می‌توانید اسناد و مدارک ساختمان را جهت مشاهده توسط اعضای ساختمان بایگانی نمایید." />
      {!enabled ? <Card className="p-8 text-center text-warning">پلن شما قابلیت استفاده از این ویژگی را ندارد.</Card> : (
        <DocumentsView buildingId={buildingId} canWrite={ctx.access.canWrite && ctx.permissions.has("documents.write")}
          docs={docs.map((d) => ({ id: d.id, title: d.title, description: d.description, createdAt: d.createdAt.toISOString(), fileId: d.attachment.id, fileName: d.attachment.originalName, size: d.attachment.size, mime: d.attachment.mimeType }))} />
      )}
    </div>
  );
}
