import { cache } from "react";
import { prisma } from "@/server/db";
import { getSessionUser, type SessionUser } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { permissionsFor, STAFF_ROLES, type Permission } from "@/server/permissions";
import { evaluateAccess, type AccessDecision } from "@/server/subscription-policy";
import { isPlanCode, planHasFeature, type Feature, type PlanCode } from "@/lib/plans";
import type { BuildingKind, BuildingRole, CurrencyUnit } from "@/generated/prisma/enums";

export interface BuildingSettings {
  id: string;
  name: string;
  kind: BuildingKind;
  address: string | null;
  workspaceId: string;
  currencyUnit: CurrencyUnit;
  roundingStep: bigint;
  areaWeightPercent: number;
  startDate: Date;
  lockedUntil: Date | null;
  penaltyEnabled: boolean;
  penaltyGraceDays: number;
  penaltyRateBps: number;
  lastPenaltyAsOf: Date | null;
  residentsCanViewExpenses: boolean;
}

export interface BuildingContext {
  user: SessionUser;
  building: BuildingSettings;
  roles: BuildingRole[];
  /** Units the user belongs to as owner/tenant/resident. */
  unitIds: string[];
  isStaff: boolean;
  permissions: Set<Permission>;
  access: AccessDecision;
  plan: PlanCode;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError("UNAUTHENTICATED");
  return user;
}

/** Load the building context for a user; throws NOT_FOUND when the user is not a member. */
export async function loadBuildingContext(user: SessionUser, buildingId: string): Promise<BuildingContext> {
  if (typeof buildingId !== "string" || buildingId.length > 64) throw new AppError("NOT_FOUND");
  const building = await prisma.building.findUnique({
    where: { id: buildingId },
    include: {
      members: { where: { userId: user.id, isActive: true }, select: { role: true, unitId: true } },
      workspace: { include: { subscription: true } },
    },
  });
  if (!building || building.members.length === 0) throw new AppError("NOT_FOUND");

  const roles = [...new Set(building.members.map((m) => m.role))];
  const unitIds = [...new Set(building.members.map((m) => m.unitId).filter((x): x is string => !!x))];
  const sub = building.workspace.subscription;
  const access = evaluateAccess(sub ? { status: sub.status, expiresAt: sub.expiresAt, planCode: sub.planCode } : null);
  if (building.isArchived) {
    access.canWrite = false;
    access.reason = "این ساختمان بایگانی شده است.";
  }
  const plan: PlanCode = sub && isPlanCode(sub.planCode) ? sub.planCode : "free";

  const { members: _m, workspace: _w, ...b } = building;
  void _m;
  void _w;
  return {
    user,
    building: b,
    roles,
    unitIds,
    isStaff: roles.some((r) => STAFF_ROLES.has(r)),
    permissions: permissionsFor(roles),
    access,
    plan,
  };
}

/** Cached per request for server components. */
export const getBuildingContext = cache(async (buildingId: string) => {
  const user = await requireUser();
  return loadBuildingContext(user, buildingId);
});

export function can(ctx: BuildingContext, permission: Permission): boolean {
  return ctx.permissions.has(permission);
}

export function requirePermission(ctx: BuildingContext, permission: Permission) {
  if (!ctx.permissions.has(permission)) throw new AppError("FORBIDDEN");
}

/** Write guard: permission + subscription write access. */
export function requireWrite(ctx: BuildingContext, permission: Permission) {
  requirePermission(ctx, permission);
  if (!ctx.access.canWrite) throw new AppError("SUBSCRIPTION_READ_ONLY", ctx.access.reason ?? undefined);
}

export function requireFeature(ctx: BuildingContext, feature: Feature) {
  if (!planHasFeature(ctx.plan, feature)) throw new AppError("FEATURE_NOT_IN_PLAN");
}

export function hasFeature(ctx: BuildingContext, feature: Feature) {
  return planHasFeature(ctx.plan, feature);
}

/** Residents may only access their own units. */
export function assertUnitAccess(ctx: BuildingContext, unitId: string) {
  if (ctx.isStaff) return;
  if (!ctx.unitIds.includes(unitId)) throw new AppError("NOT_FOUND");
}
