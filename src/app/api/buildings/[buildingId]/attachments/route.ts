import { buildingRoute } from "@/server/http/api";
import { AppError } from "@/server/errors";
import { ATTACHABLE, listAttachments, uploadAttachment, type AttachableType } from "@/server/services/attachment.service";
import { requirePermission, requireWrite, requireFeature } from "@/server/context";

function parseType(v: string | null): AttachableType {
  if (!v || !ATTACHABLE.includes(v as AttachableType) || v === "document") throw new AppError("BAD_REQUEST");
  return v as AttachableType;
}

export const GET = buildingRoute({}, async (req, { ctx }) => {
  const type = parseType(req.nextUrl.searchParams.get("type"));
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (type !== "payment") requirePermission(ctx, "finance.read");
  const items = await listAttachments(ctx, type, id);
  return { items: items.map((a) => ({ id: a.id, name: a.originalName, size: a.size, mimeType: a.mimeType, createdAt: a.createdAt })) };
});

export const POST = buildingRoute({ feature: "attachments" }, async (req, { ctx, ip }) => {
  const form = await req.formData();
  const type = parseType(String(form.get("type") ?? ""));
  if (type === "payment") {
    if (!ctx.access.canWrite) throw new AppError("SUBSCRIPTION_READ_ONLY");
    if (!ctx.isStaff) requireWrite(ctx, "payment.notice");
  } else requireWrite(ctx, "finance.write");
  requireFeature(ctx, "attachments");
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("VALIDATION", "فایل انتخاب نشده است.");
  const a = await uploadAttachment(ctx, type, String(form.get("id") ?? ""), file, ip);
  return { item: { id: a.id, name: a.originalName } };
});
