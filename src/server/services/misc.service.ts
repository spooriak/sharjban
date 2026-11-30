// Notifications, tickets, common-area reservations.
import { z } from "zod";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import { notifyRoles, notifyUsers } from "@/server/notify";
import type { BuildingContext } from "@/server/context";
import type { SessionUser } from "@/server/auth/session";
import { zId, zRequiredText, zText } from "@/lib/validation";

// ── Notifications (user-scoped) ──
export async function listNotifications(user: SessionUser, take = 50) {
  return prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take, include: { building: { select: { name: true } } } });
}
export async function unreadCount(user: SessionUser) {
  return prisma.notification.count({ where: { userId: user.id, readAt: null } });
}
export async function markRead(user: SessionUser, id?: string) {
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
}
export async function deleteNotifications(user: SessionUser, id?: string) {
  await prisma.notification.deleteMany({ where: { userId: user.id, ...(id ? { id } : {}) } });
}

// ── Tickets ──
export const ticketSchema = z.object({ body: zRequiredText(400, "متن درخواست"), smsReply: z.boolean().default(false) });
export const ticketReplySchema = z.object({ body: zRequiredText(2000, "متن پاسخ"), close: z.boolean().default(false) });

export async function listTickets(ctx: BuildingContext) {
  return prisma.ticket.findMany({ where: { workspaceId: ctx.building.workspaceId }, include: { messages: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } });
}
export async function createTicket(ctx: BuildingContext, input: z.infer<typeof ticketSchema>) {
  return prisma.ticket.create({
    data: { workspaceId: ctx.building.workspaceId, buildingId: ctx.building.id, createdById: ctx.user.id, body: input.body, smsReply: input.smsReply },
  });
}
export async function adminListTickets() {
  return prisma.ticket.findMany({ include: { messages: { orderBy: { createdAt: "asc" } }, workspace: { select: { name: true } } }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 300 });
}
export async function adminReplyTicket(admin: SessionUser, ticketId: string, input: z.infer<typeof ticketReplySchema>) {
  return prisma.$transaction(async (tx) => {
    const t = await tx.ticket.findUnique({ where: { id: ticketId } });
    if (!t) throw new AppError("NOT_FOUND");
    await tx.ticketMessage.create({ data: { ticketId, authorId: admin.id, isStaff: true, body: input.body } });
    await tx.ticket.update({ where: { id: ticketId }, data: { status: input.close ? "CLOSED" : "ANSWERED" } });
    await notifyUsers(tx, [t.createdById], { buildingId: t.buildingId ?? "", type: "ticket.reply", title: `پاسخ تیکت شماره ${t.number}`, body: input.body.slice(0, 200), link: t.buildingId ? `/b/${t.buildingId}/tickets` : undefined });
  });
}

// ── Common areas & reservations ──
export const commonAreaSchema = z.object({ name: zRequiredText(80, "عنوان"), description: zText(300, "توضیحات"), isActive: z.boolean().default(true) });
export const reservationSchema = z
  .object({ commonAreaId: zId, unitId: zId.nullable().optional(), startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }), note: zText(300, "توضیحات") })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), { message: "زمان پایان باید بعد از زمان شروع باشد", path: ["endsAt"] });
export const reservationReviewSchema = z.object({ status: z.enum(["APPROVED", "REJECTED", "CANCELLED"]) });

export async function listCommonAreas(ctx: BuildingContext) {
  return prisma.commonArea.findMany({ where: { buildingId: ctx.building.id }, orderBy: { createdAt: "asc" } });
}
export async function saveCommonArea(ctx: BuildingContext, id: string | null, input: z.infer<typeof commonAreaSchema>) {
  if (id) {
    const r = await prisma.commonArea.updateMany({ where: { id, buildingId: ctx.building.id }, data: input });
    if (r.count !== 1) throw new AppError("NOT_FOUND");
    return prisma.commonArea.findUniqueOrThrow({ where: { id } });
  }
  return prisma.commonArea.create({ data: { ...input, buildingId: ctx.building.id } });
}

export async function listReservations(ctx: BuildingContext, from: Date, to: Date) {
  return prisma.reservation.findMany({
    where: { buildingId: ctx.building.id, startsAt: { lt: to }, endsAt: { gt: from }, ...(ctx.isStaff ? {} : { OR: [{ status: "APPROVED" }, { requestedById: ctx.user.id }] }) },
    include: { commonArea: true, unit: { select: { number: true } } },
    orderBy: { startsAt: "asc" },
  });
}

export async function requestReservation(ctx: BuildingContext, input: z.infer<typeof reservationSchema>, ip?: string) {
  const area = await prisma.commonArea.findFirst({ where: { id: input.commonAreaId, buildingId: ctx.building.id, isActive: true } });
  if (!area) throw new AppError("VALIDATION", "فضای مشاع انتخاب‌شده معتبر نیست.");
  const unitId = input.unitId ?? ctx.unitIds[0] ?? null;
  if (unitId && !ctx.isStaff && !ctx.unitIds.includes(unitId)) throw new AppError("FORBIDDEN");
  return prisma.$transaction(async (tx) => {
    const r = await tx.reservation.create({
      data: {
        buildingId: ctx.building.id, commonAreaId: area.id, unitId, requestedById: ctx.user.id,
        startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt), note: input.note,
        status: ctx.permissions.has("reservations.review") ? "APPROVED" : "PENDING",
        reviewedById: ctx.permissions.has("reservations.review") ? ctx.user.id : null,
      },
    });
    if (r.status === "APPROVED") await assertNoOverlap(tx, r.id, area.id, r.startsAt, r.endsAt);
    await audit(tx, ctx, { action: "reservation.create", entityType: "reservation", entityId: r.id, after: r }, ip);
    if (r.status === "PENDING") {
      await notifyRoles(tx, ["ADMIN"], { buildingId: ctx.building.id, type: "reservation", title: "درخواست رزرو مشاعات", body: area.name, link: `/b/${ctx.building.id}/common-areas` }, ctx.user.id);
    }
    return r;
  });
}

async function assertNoOverlap(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], id: string, areaId: string, startsAt: Date, endsAt: Date) {
  const clash = await tx.reservation.count({ where: { id: { not: id }, commonAreaId: areaId, status: "APPROVED", startsAt: { lt: endsAt }, endsAt: { gt: startsAt } } });
  if (clash > 0) throw new AppError("CONFLICT", "در این بازه زمانی رزرو تایید شده دیگری وجود دارد.");
}

export async function reviewReservation(ctx: BuildingContext, id: string, status: "APPROVED" | "REJECTED" | "CANCELLED", ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.reservation.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    const canReview = ctx.permissions.has("reservations.review");
    if (!canReview && !(status === "CANCELLED" && before.requestedById === ctx.user.id)) throw new AppError("FORBIDDEN");
    if (status === "APPROVED") await assertNoOverlap(tx, id, before.commonAreaId, before.startsAt, before.endsAt);
    const after = await tx.reservation.update({ where: { id }, data: { status, reviewedById: ctx.user.id } });
    await audit(tx, ctx, { action: `reservation.${status.toLowerCase()}`, entityType: "reservation", entityId: id, before, after }, ip);
    if (before.requestedById !== ctx.user.id) {
      await notifyUsers(tx, [before.requestedById], { buildingId: ctx.building.id, type: "reservation", title: status === "APPROVED" ? "رزرو تایید شد" : "رزرو تایید نشد", body: "وضعیت درخواست رزرو شما تغییر کرد.", link: `/b/${ctx.building.id}/common-areas` });
    }
    return after;
  });
}
