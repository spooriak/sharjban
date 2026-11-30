import { z } from "zod";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import type { BuildingContext } from "@/server/context";
import { generateToken, hashToken } from "@/server/auth/tokens";
import { hashPassword } from "@/server/auth/password";
import { smsProvider } from "@/server/sms";
import { zId, zMobile, zRequiredText } from "@/lib/validation";
import type { BuildingRole } from "@/generated/prisma/enums";

const ROLES = ["ADMIN", "ACCOUNTANT", "BOARD_MEMBER", "OWNER", "TENANT", "RESIDENT"] as const;
const UNIT_ROLES = new Set<BuildingRole>(["OWNER", "TENANT", "RESIDENT"]);
const INVITE_DAYS = 7;

export const invitationSchema = z
  .object({
    name: zRequiredText(100, "نام"),
    mobile: zMobile.optional().nullable(),
    email: z.string().trim().email("ایمیل نامعتبر است").max(200).optional().nullable().or(z.literal("").transform(() => null)),
    role: z.enum(ROLES),
    unitId: zId.optional().nullable(),
    contactId: zId.optional().nullable(),
  })
  .refine((v) => v.mobile || v.email, { message: "موبایل یا ایمیل الزامی است", path: ["mobile"] })
  .refine((v) => !UNIT_ROLES.has(v.role) || !!v.unitId, { message: "برای مالک/مستاجر/ساکن انتخاب واحد الزامی است", path: ["unitId"] });

export const bulkInviteSchema = z.object({ contactIds: z.array(zId).min(1, "حداقل یک نفر را انتخاب کنید").max(500) });
export const memberUpdateSchema = z.object({ role: z.enum(ROLES), unitId: zId.nullable().optional(), isActive: z.boolean() });

export const acceptInviteSchema = z
  .object({
    token: z.string().min(20).max(200),
    name: zRequiredText(100, "نام"),
    password: z.string().min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد").max(128),
  });

function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function invitationText(buildingName: string, link: string) {
  return `با سلام\nعضویت شما در سامانه مدیریت ساختمان «${buildingName}» انجام شد.\nبرای مشاهده صورت‌حساب واحد و اطلاعیه‌ها از لینک زیر وارد شوید:\n${link}`;
}

export async function listMembers(ctx: BuildingContext) {
  const [members, invitations] = await Promise.all([
    prisma.buildingMember.findMany({
      where: { buildingId: ctx.building.id },
      include: { user: { select: { id: true, name: true, mobile: true, email: true, lastLoginAt: true, wpUserId: true } }, unit: { select: { id: true, number: true } } },
      orderBy: [{ isActive: "desc" }, { role: "asc" }, { createdAt: "asc" }],
    }),
    prisma.invitation.findMany({ where: { buildingId: ctx.building.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
  ]);
  return { members, invitations };
}

async function createInvitationTx(ctx: BuildingContext, input: z.infer<typeof invitationSchema>) {
  if (input.unitId) {
    const u = await prisma.unit.findFirst({ where: { id: input.unitId, buildingId: ctx.building.id } });
    if (!u) throw new AppError("VALIDATION", "واحد انتخاب‌شده معتبر نیست.");
  }
  const token = generateToken();
  const inv = await prisma.invitation.create({
    data: {
      buildingId: ctx.building.id,
      tokenHash: hashToken(token),
      name: input.name,
      mobile: input.mobile ?? null,
      email: input.email ?? null,
      role: input.role,
      unitId: UNIT_ROLES.has(input.role) ? (input.unitId ?? null) : null,
      contactId: input.contactId ?? null,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      createdById: ctx.user.id,
    },
  });
  const link = `${appUrl()}/invite/${token}`;
  let smsSent = false;
  if (inv.mobile) {
    const sms = smsProvider();
    const r = await sms.send(inv.mobile, invitationText(ctx.building.name, link));
    smsSent = r.ok && sms.delivers;
  }
  return { invitation: inv, link, smsSent };
}

export async function createInvitation(ctx: BuildingContext, input: z.infer<typeof invitationSchema>, ip?: string) {
  const r = await createInvitationTx(ctx, input);
  await prisma.$transaction((tx) => audit(tx, ctx, { action: "invitation.create", entityType: "invitation", entityId: r.invitation.id, after: { ...r.invitation, tokenHash: undefined } }, ip));
  return r;
}

/** Invite unit contacts (screen 30). */
export async function inviteContacts(ctx: BuildingContext, contactIds: string[], ip?: string) {
  const contacts = await prisma.unitContact.findMany({ where: { id: { in: contactIds }, unit: { buildingId: ctx.building.id } }, include: { unit: true } });
  if (contacts.length !== new Set(contactIds).size) throw new AppError("VALIDATION", "برخی مخاطبین معتبر نیستند.");
  const results = [];
  for (const c of contacts) {
    const role: BuildingRole = c.relation === "TENANT" ? "TENANT" : c.relation === "OWNER" ? "OWNER" : "RESIDENT";
    const r = await createInvitation(ctx, { name: c.name, mobile: c.mobile, email: null, role, unitId: c.unitId, contactId: c.id }, ip);
    results.push({ contactId: c.id, name: c.name, unitNumber: c.unit.number, link: r.link, smsSent: r.smsSent });
  }
  return { results, smsDelivers: smsProvider().delivers };
}

export async function revokeInvitation(ctx: BuildingContext, id: string) {
  const r = await prisma.invitation.updateMany({ where: { id, buildingId: ctx.building.id, acceptedAt: null }, data: { revokedAt: new Date() } });
  if (r.count !== 1) throw new AppError("NOT_FOUND");
}

export async function updateMember(ctx: BuildingContext, id: string, input: z.infer<typeof memberUpdateSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.buildingMember.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    if (UNIT_ROLES.has(input.role) && !input.unitId) throw new AppError("VALIDATION", "برای این نقش انتخاب واحد الزامی است.");
    if (input.unitId) {
      const u = await tx.unit.findFirst({ where: { id: input.unitId, buildingId: ctx.building.id } });
      if (!u) throw new AppError("VALIDATION", "واحد انتخاب‌شده معتبر نیست.");
    }
    // Never leave the building without an active admin.
    if (before.role === "ADMIN" && (input.role !== "ADMIN" || !input.isActive)) {
      const admins = await tx.buildingMember.count({ where: { buildingId: ctx.building.id, role: "ADMIN", isActive: true, id: { not: id } } });
      if (admins === 0) throw new AppError("CONFLICT", "ساختمان باید حداقل یک مدیر فعال داشته باشد.");
    }
    const after = await tx.buildingMember.update({
      where: { id },
      data: { role: input.role, unitId: UNIT_ROLES.has(input.role) ? (input.unitId ?? null) : null, isActive: input.isActive },
    });
    await audit(tx, ctx, { action: "member.update", entityType: "member", entityId: id, before, after }, ip);
    return after;
  });
}

/** Public: look up invitation by token (for the accept page). */
export async function findInvitation(token: string) {
  const inv = await prisma.invitation.findUnique({ where: { tokenHash: hashToken(token) }, include: { building: { select: { name: true } } } });
  if (!inv || inv.acceptedAt || inv.revokedAt || inv.expiresAt < new Date()) return null;
  return inv;
}

/** Accept an invitation: creates (or reuses) the user and the membership, single-use. */
export async function acceptInvitation(input: z.infer<typeof acceptInviteSchema>, existingUserId?: string | null) {
  const passwordHash = await hashPassword(input.password);
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invitation.findUnique({ where: { tokenHash: hashToken(input.token) } });
    if (!inv || inv.acceptedAt || inv.revokedAt || inv.expiresAt < new Date()) throw new AppError("NOT_FOUND", "لینک دعوت نامعتبر یا منقضی شده است.");
    const claimed = await tx.invitation.updateMany({ where: { id: inv.id, acceptedAt: null }, data: { acceptedAt: new Date() } });
    if (claimed.count !== 1) throw new AppError("CONFLICT", "این دعوت‌نامه قبلاً استفاده شده است.");

    let user = existingUserId ? await tx.user.findUnique({ where: { id: existingUserId } }) : null;
    if (!user && inv.mobile) user = await tx.user.findUnique({ where: { mobile: inv.mobile } });
    if (!user && inv.email) user = await tx.user.findUnique({ where: { email: inv.email } });
    if (user && !existingUserId) {
      // Existing account: do not overwrite credentials through an invitation link.
      throw new AppError("CONFLICT", "حساب کاربری با این موبایل/ایمیل وجود دارد. ابتدا وارد شوید و سپس لینک دعوت را باز کنید.");
    }
    if (!user) {
      user = await tx.user.create({ data: { name: input.name, mobile: inv.mobile, email: inv.email, passwordHash } });
    }
    const exists = await tx.buildingMember.findFirst({ where: { buildingId: inv.buildingId, userId: user.id, role: inv.role, unitId: inv.unitId } });
    if (exists) await tx.buildingMember.update({ where: { id: exists.id }, data: { isActive: true } });
    else await tx.buildingMember.create({ data: { buildingId: inv.buildingId, userId: user.id, role: inv.role, unitId: inv.unitId } });
    if (inv.contactId) await tx.unitContact.updateMany({ where: { id: inv.contactId }, data: { userId: user.id } });
    await audit(tx, { user: { id: user.id }, building: { id: inv.buildingId } }, { action: "invitation.accept", entityType: "invitation", entityId: inv.id });
    return { userId: user.id, buildingId: inv.buildingId };
  });
}
