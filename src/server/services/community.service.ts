// Announcements, polls, documents, reminders, contacts, notifications.
import { z } from "zod";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import { notifyAllMembers } from "@/server/notify";
import type { BuildingContext } from "@/server/context";
import { zIsoDate, zRequiredText, zText } from "@/lib/validation";
import { isoToDate } from "@/lib/jalali";
import { storeFile, deleteStoredFile } from "@/server/storage/files";

export const announcementSchema = z.object({ title: zRequiredText(50, "تیتر خبر"), body: zRequiredText(5000, "متن خبر"), notify: z.boolean().default(true) });
export const pollSchema = z.object({
  question: zRequiredText(200, "سوال"),
  options: z.array(z.string().trim().min(1, "گزینه خالی است").max(100)).min(2, "حداقل دو گزینه لازم است").max(10),
  closesAt: zIsoDate.nullable().optional(),
});
export const reminderSchema = z.object({ title: zRequiredText(100, "عنوان"), date: zIsoDate, description: zText(500, "توضیحات"), isDone: z.boolean().default(false) });
export const contactSchema = z.object({ name: zRequiredText(100, "نام"), phone: zRequiredText(30, "شماره تماس"), category: zText(50, "دسته"), description: zText(300, "توضیحات") });

// ── Announcements ──
export async function listAnnouncements(ctx: BuildingContext) {
  return prisma.announcement.findMany({ where: { buildingId: ctx.building.id }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
}

export async function saveAnnouncement(ctx: BuildingContext, id: string | null, input: z.infer<typeof announcementSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const data = { title: input.title, body: input.body };
    if (id) {
      const before = await tx.announcement.findFirst({ where: { id, buildingId: ctx.building.id } });
      if (!before) throw new AppError("NOT_FOUND");
      const after = await tx.announcement.update({ where: { id }, data });
      await audit(tx, ctx, { action: "announcement.update", entityType: "announcement", entityId: id, before, after }, ip);
      return after;
    }
    const min = await tx.announcement.aggregate({ where: { buildingId: ctx.building.id }, _min: { sortOrder: true } });
    const a = await tx.announcement.create({ data: { ...data, buildingId: ctx.building.id, createdById: ctx.user.id, sortOrder: (min._min.sortOrder ?? 1) - 1 } });
    await audit(tx, ctx, { action: "announcement.create", entityType: "announcement", entityId: a.id, after: a }, ip);
    if (input.notify) {
      await notifyAllMembers(tx, { buildingId: ctx.building.id, type: "announcement", title: "اطلاعیه جدید", body: a.title, link: `/b/${ctx.building.id}/announcements` }, ctx.user.id);
    }
    return a;
  });
}

export async function deleteAnnouncement(ctx: BuildingContext, id: string, ip?: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.announcement.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    await tx.announcement.delete({ where: { id } });
    await audit(tx, ctx, { action: "announcement.delete", entityType: "announcement", entityId: id, before }, ip);
  });
}

/** Move an announcement up or down (swap sort order with neighbour). */
export async function moveAnnouncement(ctx: BuildingContext, id: string, direction: "up" | "down") {
  await prisma.$transaction(async (tx) => {
    const list = await tx.announcement.findMany({ where: { buildingId: ctx.building.id }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
    const i = list.findIndex((a) => a.id === id);
    if (i < 0) throw new AppError("NOT_FOUND");
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    for (let k = 0; k < list.length; k++) await tx.announcement.update({ where: { id: list[k].id }, data: { sortOrder: k } });
  });
}

// ── Polls ──
export async function listPolls(ctx: BuildingContext) {
  const polls = await prisma.poll.findMany({
    where: { buildingId: ctx.building.id },
    include: { options: { orderBy: { order: "asc" }, include: { _count: { select: { votes: true } } } }, votes: { where: { userId: ctx.user.id } } },
    orderBy: { createdAt: "desc" },
  });
  return polls.map((p) => ({
    id: p.id,
    question: p.question,
    closesAt: p.closesAt,
    createdAt: p.createdAt,
    isClosed: !!p.closesAt && p.closesAt < new Date(),
    myOptionId: p.votes[0]?.optionId ?? null,
    options: p.options.map((o) => ({ id: o.id, text: o.text, votes: o._count.votes })),
    totalVotes: p.options.reduce((s, o) => s + o._count.votes, 0),
  }));
}

export async function createPoll(ctx: BuildingContext, input: z.infer<typeof pollSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const p = await tx.poll.create({
      data: {
        buildingId: ctx.building.id,
        question: input.question,
        closesAt: input.closesAt ? new Date(`${input.closesAt}T20:29:59Z`) : null,
        createdById: ctx.user.id,
        options: { create: input.options.map((text, order) => ({ text, order })) },
      },
    });
    await audit(tx, ctx, { action: "poll.create", entityType: "poll", entityId: p.id, after: { ...p, options: input.options } }, ip);
    await notifyAllMembers(tx, { buildingId: ctx.building.id, type: "poll", title: "نظرسنجی جدید", body: p.question, link: `/b/${ctx.building.id}/announcements?tab=polls` }, ctx.user.id);
    return p;
  });
}

export async function vote(ctx: BuildingContext, pollId: string, optionId: string) {
  const poll = await prisma.poll.findFirst({ where: { id: pollId, buildingId: ctx.building.id }, include: { options: true } });
  if (!poll) throw new AppError("NOT_FOUND");
  if (poll.closesAt && poll.closesAt < new Date()) throw new AppError("CONFLICT", "مهلت شرکت در این نظرسنجی به پایان رسیده است.");
  if (!poll.options.some((o) => o.id === optionId)) throw new AppError("VALIDATION", "گزینه نامعتبر است.");
  try {
    await prisma.pollVote.create({ data: { pollId, optionId, userId: ctx.user.id } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new AppError("CONFLICT", "شما قبلاً در این نظرسنجی شرکت کرده‌اید.");
    throw e;
  }
}

export async function deletePoll(ctx: BuildingContext, id: string, ip?: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.poll.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    await tx.poll.delete({ where: { id } });
    await audit(tx, ctx, { action: "poll.delete", entityType: "poll", entityId: id, before }, ip);
  });
}

// ── Documents ──
export async function listDocuments(ctx: BuildingContext) {
  const docs = await prisma.buildingDocument.findMany({ where: { buildingId: ctx.building.id }, orderBy: { createdAt: "desc" } });
  const atts = await prisma.attachment.findMany({ where: { id: { in: docs.map((d) => d.attachmentId) } } });
  return docs.map((d) => ({ ...d, attachment: atts.find((a) => a.id === d.attachmentId)! }));
}

export async function createDocument(ctx: BuildingContext, title: string, description: string | null, file: File, ip?: string) {
  const buf = Buffer.from(await file.arrayBuffer());
  const stored = await storeFile(ctx.building.id, buf, file.name);
  try {
    return await prisma.$transaction(async (tx) => {
      const docId = crypto.randomUUID();
      const att = await tx.attachment.create({ data: { buildingId: ctx.building.id, entityType: "document", entityId: docId, uploadedById: ctx.user.id, ...stored } });
      const doc = await tx.buildingDocument.create({ data: { id: docId, buildingId: ctx.building.id, title, description, attachmentId: att.id, createdById: ctx.user.id } });
      await audit(tx, ctx, { action: "document.create", entityType: "document", entityId: doc.id, after: doc }, ip);
      await notifyAllMembers(tx, { buildingId: ctx.building.id, type: "document", title: "سند جدید ساختمان", body: title, link: `/b/${ctx.building.id}/documents` }, ctx.user.id);
      return doc;
    });
  } catch (e) {
    await deleteStoredFile(stored.storageKey);
    throw e;
  }
}

export async function deleteDocument(ctx: BuildingContext, id: string, ip?: string) {
  const doc = await prisma.buildingDocument.findFirst({ where: { id, buildingId: ctx.building.id } });
  if (!doc) throw new AppError("NOT_FOUND");
  const att = await prisma.attachment.findUnique({ where: { id: doc.attachmentId } });
  await prisma.$transaction(async (tx) => {
    await tx.buildingDocument.delete({ where: { id } });
    if (att) await tx.attachment.delete({ where: { id: att.id } });
    await audit(tx, ctx, { action: "document.delete", entityType: "document", entityId: id, before: doc }, ip);
  });
  if (att) await deleteStoredFile(att.storageKey);
}

// ── Reminders ──
export async function listReminders(ctx: BuildingContext, from?: string, to?: string) {
  return prisma.reminder.findMany({
    where: { buildingId: ctx.building.id, date: { ...(from ? { gte: isoToDate(from) } : {}), ...(to ? { lte: isoToDate(to) } : {}) } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });
}

export async function saveReminder(ctx: BuildingContext, id: string | null, input: z.infer<typeof reminderSchema>) {
  const data = { title: input.title, date: isoToDate(input.date), description: input.description, isDone: input.isDone };
  if (id) {
    const r = await prisma.reminder.updateMany({ where: { id, buildingId: ctx.building.id }, data });
    if (r.count !== 1) throw new AppError("NOT_FOUND");
    return prisma.reminder.findUniqueOrThrow({ where: { id } });
  }
  return prisma.reminder.create({ data: { ...data, buildingId: ctx.building.id, createdById: ctx.user.id } });
}

export async function deleteReminder(ctx: BuildingContext, id: string) {
  const r = await prisma.reminder.deleteMany({ where: { id, buildingId: ctx.building.id } });
  if (r.count !== 1) throw new AppError("NOT_FOUND");
}

// ── Contacts ──
export async function listContacts(ctx: BuildingContext, q?: string) {
  return prisma.contact.findMany({
    where: {
      buildingId: ctx.building.id,
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { category: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { name: "asc" },
  });
}

export async function saveContact(ctx: BuildingContext, id: string | null, input: z.infer<typeof contactSchema>) {
  if (id) {
    const r = await prisma.contact.updateMany({ where: { id, buildingId: ctx.building.id }, data: input });
    if (r.count !== 1) throw new AppError("NOT_FOUND");
    return prisma.contact.findUniqueOrThrow({ where: { id } });
  }
  return prisma.contact.create({ data: { ...input, buildingId: ctx.building.id } });
}

export async function deleteContact(ctx: BuildingContext, id: string) {
  const r = await prisma.contact.deleteMany({ where: { id, buildingId: ctx.building.id } });
  if (r.count !== 1) throw new AppError("NOT_FOUND");
}

// ── Audit history (تاریخچه) ──
export async function entityHistory(ctx: BuildingContext, entityType: string, entityId: string) {
  const logs = await prisma.auditLog.findMany({
    where: { buildingId: ctx.building.id, entityType, entityId },
    orderBy: { createdAt: "asc" },
  });
  const actors = await prisma.user.findMany({ where: { id: { in: logs.map((l) => l.actorId).filter((x): x is string => !!x) } }, select: { id: true, name: true } });
  return logs.map((l) => ({ ...l, actorName: actors.find((a) => a.id === l.actorId)?.name ?? "سیستم" }));
}
