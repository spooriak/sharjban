import type { BuildingRole } from "@/generated/prisma/enums";

export type Permission =
  | "building.manage"
  | "units.read"
  | "units.write"
  | "finance.read"
  | "finance.write"
  | "reports.read"
  | "payment.notice"
  | "announcements.write"
  | "documents.write"
  | "reminders.manage"
  | "contacts.manage"
  | "reservations.review"
  | "reservations.request"
  | "tickets.use"
  | "audit.read";

const STAFF_READ: Permission[] = ["units.read", "finance.read", "reports.read", "reminders.manage", "contacts.manage", "audit.read"];
const RESIDENT: Permission[] = ["payment.notice", "reservations.request"];

export const ROLE_PERMISSIONS: Record<BuildingRole, readonly Permission[]> = {
  ADMIN: [
    ...STAFF_READ, "building.manage", "units.write", "finance.write", "announcements.write",
    "documents.write", "reservations.review", "reservations.request", "tickets.use",
  ],
  ACCOUNTANT: [...STAFF_READ, "units.write", "finance.write", "tickets.use"],
  BOARD_MEMBER: [...STAFF_READ, "announcements.write"],
  OWNER: RESIDENT,
  TENANT: RESIDENT,
  RESIDENT: RESIDENT,
};

export const STAFF_ROLES: ReadonlySet<BuildingRole> = new Set(["ADMIN", "ACCOUNTANT", "BOARD_MEMBER"]);

export function permissionsFor(roles: BuildingRole[]): Set<Permission> {
  const out = new Set<Permission>();
  for (const r of roles) for (const p of ROLE_PERMISSIONS[r]) out.add(p);
  return out;
}
