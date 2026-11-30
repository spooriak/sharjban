import { z } from "zod";
import { prisma, type Tx } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import { evaluateAccess } from "@/server/subscription-policy";
import { zIsoDate, zRequiredText, zText, zAmountOrZero, zInt } from "@/lib/validation";
import { isoToDate, todayIso } from "@/lib/jalali";
import type { SessionUser } from "@/server/auth/session";
import type { BuildingContext } from "@/server/context";
import type { BuildingKind } from "@/generated/prisma/enums";
import { termsFor } from "@/lib/terms";

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "شارژ دوره‌ای ساختمان", systemKey: "PERIODIC_CHARGE" },
  { name: "جریمه دیرکرد", systemKey: "LATE_PENALTY" },
  { name: "تعمیرات ساختمان", systemKey: null },
  { name: "نظافت ساختمان", systemKey: null },
  { name: "قبض برق عمومی ساختمان", systemKey: null },
  { name: "قبض آب و گاز", systemKey: null },
  { name: "تعمیر و نگهداری آسانسور", systemKey: null },
  { name: "دورهمی ساختمان", systemKey: null },
];
export const DEFAULT_INCOME_CATEGORIES = ["اجاره مشاعات", "سود سپرده", "سایر درآمدها"];

export const COMMERCIAL_EXPENSE_CATEGORIES = [
  { name: "شارژ دوره‌ای مجتمع", systemKey: "PERIODIC_CHARGE" },
  { name: "جریمه دیرکرد", systemKey: "LATE_PENALTY" },
  { name: "نگهبانی و حراست", systemKey: null },
  { name: "نظافت مشاعات", systemKey: null },
  { name: "قبض برق مشاعات", systemKey: null },
  { name: "قبض آب و گاز", systemKey: null },
  { name: "آسانسور و پله برقی", systemKey: null },
  { name: "سرمایش و گرمایش مرکزی", systemKey: null },
  { name: "تبلیغات و تبلیغات محیطی مجتمع", systemKey: null },
  { name: "بیمه مجتمع", systemKey: null },
  { name: "تعمیرات و نگهداری", systemKey: null },
];
export const COMMERCIAL_INCOME_CATEGORIES = ["اجاره فضای تبلیغاتی", "درآمد پارکینگ", "اجاره غرفه موقت", "سود سپرده", "سایر درآمدها"];

/** Create a building with default funds, block and categories inside an existing transaction. */
export async function provisionBuilding(tx: Tx, workspaceId: string, adminUserId: string, input: { name: string; kind?: BuildingKind; address?: string | null; currencyUnit?: "RIAL" | "TOMAN"; startDate?: string }) {
  const kind = input.kind ?? "RESIDENTIAL";
  const expenseCats = kind === "COMMERCIAL" ? COMMERCIAL_EXPENSE_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  const incomeCats = kind === "COMMERCIAL" ? COMMERCIAL_INCOME_CATEGORIES : DEFAULT_INCOME_CATEGORIES;
  const building = await tx.building.create({
    data: {
      workspaceId,
      name: input.name,
      kind,
      address: input.address ?? null,
      currencyUnit: input.currencyUnit ?? "RIAL",
      startDate: isoToDate(input.startDate ?? todayIso()),
    },
  });
  await tx.buildingMember.create({ data: { buildingId: building.id, userId: adminUserId, role: "ADMIN" } });
  await tx.fund.create({ data: { buildingId: building.id, name: termsFor(kind).defaultFund, type: "CASH", isDefault: true } });
  await tx.block.create({ data: { buildingId: building.id, number: 1, title: null } });
  await tx.category.createMany({
    data: [
      ...expenseCats.map((c) => ({ buildingId: building.id, kind: "EXPENSE" as const, name: c.name, systemKey: c.systemKey })),
      ...incomeCats.map((name) => ({ buildingId: building.id, kind: "INCOME" as const, name })),
    ],
  });
  return building;
}

export const createBuildingSchema = z.object({
  name: zRequiredText(120, "نام ساختمان"),
  kind: z.enum(["RESIDENTIAL", "COMMERCIAL"]).default("RESIDENTIAL"),
  address: zText(300, "آدرس"),
  currencyUnit: z.enum(["RIAL", "TOMAN"]).default("RIAL"),
  startDate: zIsoDate.optional(),
});

export const updateBuildingSchema = z.object({
  name: zRequiredText(120, "نام ساختمان"),
  address: zText(300, "آدرس"),
  currencyUnit: z.enum(["RIAL", "TOMAN"]),
  roundingStep: zAmountOrZero.refine((v) => v >= 1n, "گام گرد کردن باید حداقل ۱ ریال باشد"),
  areaWeightPercent: zInt(0, 100),
  startDate: zIsoDate,
  lockedUntil: zIsoDate.nullable().optional(),
  penaltyEnabled: z.boolean(),
  penaltyGraceDays: zInt(0, 365),
  penaltyRateBps: zInt(0, 10_000),
  residentsCanViewExpenses: z.boolean(),
});

/** Buildings the user can access, with role info and subscription summary (building switcher). */
export async function listUserBuildings(user: SessionUser) {
  const memberships = await prisma.buildingMember.findMany({
    where: { userId: user.id, isActive: true, building: { isArchived: false } },
    include: {
      unit: { select: { number: true, title: true } },
      building: { select: { id: true, name: true, kind: true, workspace: { select: { subscription: true } } } },
    },
    orderBy: [{ building: { kind: "asc" } }, { building: { name: "asc" } }, { role: "asc" }],
  });
  return memberships.map((m) => {
    const sub = m.building.workspace.subscription;
    const access = evaluateAccess(sub ? { status: sub.status, expiresAt: sub.expiresAt, planCode: sub.planCode } : null);
    return {
      buildingId: m.building.id,
      buildingName: m.building.name,
      kind: m.building.kind,
      role: m.role,
      unitNumber: m.unit?.number ?? null,
      unitTitle: m.unit?.title ?? null,
      daysRemaining: access.daysRemaining,
      canWrite: access.canWrite,
    };
  });
}

/** Workspaces in which the user may create buildings (owner or manager). */
export async function userWorkspaces(user: SessionUser) {
  return prisma.workspace.findMany({
    where: { OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }] },
    include: { subscription: true, _count: { select: { buildings: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function createBuilding(user: SessionUser, input: z.input<typeof createBuildingSchema>) {
  // Each subscription covers one building (as sold on the website): use a writable workspace
  // that does not have a building yet.
  const workspaces = await userWorkspaces(user);
  if (workspaces.length === 0) throw new AppError("FORBIDDEN", "برای ایجاد ساختمان ابتدا باید اشتراک تهیه کنید.");
  const writable = workspaces.filter((w) => {
    const sub = w.subscription;
    return evaluateAccess(sub ? { status: sub.status, expiresAt: sub.expiresAt, planCode: sub.planCode } : null).canWrite;
  });
  if (writable.length === 0) throw new AppError("SUBSCRIPTION_READ_ONLY", "اشتراک فعالی برای ایجاد ساختمان ندارید.");
  const ws = writable.find((w) => w._count.buildings === 0);
  if (!ws) throw new AppError("CONFLICT", "هر اشتراک برای یک ساختمان است. برای ساختمان جدید، از وب‌سایت اشتراک جدید تهیه کنید.");

  // A paid subscription is bought for one product line; only free/owner workspaces may choose.
  const sub = ws.subscription;
  const paid = !!sub?.wpSubscriptionId && sub.planCode !== "free";
  const kind = paid ? sub.buildingKind : input.kind;

  return prisma.$transaction(async (tx) => {
    const building = await provisionBuilding(tx, ws.id, user.id, { ...input, kind });
    await audit(tx, { user, building }, { action: "building.create", entityType: "building", entityId: building.id, after: building });
    return building;
  });
}

export async function updateBuilding(ctx: BuildingContext, input: z.infer<typeof updateBuildingSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.building.findUniqueOrThrow({ where: { id: ctx.building.id } });
    const after = await tx.building.update({
      where: { id: ctx.building.id },
      data: {
        name: input.name,
        address: input.address,
        currencyUnit: input.currencyUnit,
        roundingStep: input.roundingStep,
        areaWeightPercent: input.areaWeightPercent,
        startDate: isoToDate(input.startDate),
        lockedUntil: input.lockedUntil ? isoToDate(input.lockedUntil) : null,
        penaltyEnabled: input.penaltyEnabled,
        penaltyGraceDays: input.penaltyGraceDays,
        penaltyRateBps: input.penaltyRateBps,
        residentsCanViewExpenses: input.residentsCanViewExpenses,
      },
    });
    await audit(tx, ctx, { action: "building.update", entityType: "building", entityId: after.id, before, after }, ip);
    return after;
  });
}
