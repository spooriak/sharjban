import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import type { BuildingContext } from "@/server/context";
import { storeFile, deleteStoredFile, readStoredFile } from "@/server/storage/files";

export const ATTACHABLE = ["expense", "income", "charge", "payment", "document"] as const;
export type AttachableType = (typeof ATTACHABLE)[number];

async function assertEntity(ctx: BuildingContext, type: AttachableType, id: string) {
  const b = ctx.building.id;
  const found =
    type === "expense" ? await prisma.expense.findFirst({ where: { id, buildingId: b } })
    : type === "income" ? await prisma.income.findFirst({ where: { id, buildingId: b } })
    : type === "charge" ? await prisma.chargeBatch.findFirst({ where: { id, buildingId: b } })
    : type === "payment" ? await prisma.payment.findFirst({ where: { id, buildingId: b } })
    : true;
  if (!found) throw new AppError("NOT_FOUND");
  if (type === "payment" && !ctx.isStaff) {
    const p = found as { unitId: string; submittedById: string };
    if (!ctx.unitIds.includes(p.unitId)) throw new AppError("NOT_FOUND");
  }
}

export async function uploadAttachment(ctx: BuildingContext, type: AttachableType, entityId: string, file: File, ip?: string) {
  await assertEntity(ctx, type, entityId);
  const buf = Buffer.from(await file.arrayBuffer());
  const stored = await storeFile(ctx.building.id, buf, file.name);
  try {
    return await prisma.$transaction(async (tx) => {
      const a = await tx.attachment.create({
        data: { buildingId: ctx.building.id, entityType: type, entityId, uploadedById: ctx.user.id, ...stored },
      });
      await audit(tx, ctx, { action: "attachment.create", entityType: type, entityId, after: { id: a.id, name: a.originalName, size: a.size } }, ip);
      return a;
    });
  } catch (e) {
    await deleteStoredFile(stored.storageKey);
    throw e;
  }
}

export async function listAttachments(ctx: BuildingContext, type: AttachableType, entityId: string) {
  return prisma.attachment.findMany({ where: { buildingId: ctx.building.id, entityType: type, entityId }, orderBy: { createdAt: "asc" } });
}

/** Authorization for downloads: documents are visible to all members; payment files to staff and the payer's unit; others to staff. */
export async function readAttachment(ctx: BuildingContext, id: string) {
  const a = await prisma.attachment.findFirst({ where: { id, buildingId: ctx.building.id } });
  if (!a) throw new AppError("NOT_FOUND");
  if (!ctx.isStaff && a.entityType !== "document") {
    if (a.entityType === "payment") {
      const p = await prisma.payment.findFirst({ where: { id: a.entityId, buildingId: ctx.building.id } });
      if (!p || !ctx.unitIds.includes(p.unitId)) throw new AppError("NOT_FOUND");
    } else if (!(a.entityType === "expense" && ctx.building.residentsCanViewExpenses)) {
      throw new AppError("NOT_FOUND");
    }
  }
  const data = await readStoredFile(a.storageKey);
  return { attachment: a, data };
}

export async function deleteAttachment(ctx: BuildingContext, id: string, ip?: string) {
  const a = await prisma.attachment.findFirst({ where: { id, buildingId: ctx.building.id } });
  if (!a) throw new AppError("NOT_FOUND");
  await prisma.$transaction(async (tx) => {
    await tx.attachment.delete({ where: { id } });
    await audit(tx, ctx, { action: "attachment.delete", entityType: a.entityType, entityId: a.entityId, before: { id: a.id, name: a.originalName } }, ip);
  });
  await deleteStoredFile(a.storageKey);
}
