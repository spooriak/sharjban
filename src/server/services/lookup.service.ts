import { prisma } from "@/server/db";
import type { BuildingContext } from "@/server/context";

/** Light-weight option lists for forms (always tenant-scoped). */
export async function formLookups(ctx: BuildingContext) {
  const b = ctx.building.id;
  const [units, funds, categories, blocks] = await Promise.all([
    prisma.unit.findMany({
      where: { buildingId: b, isArchived: false, ...(ctx.isStaff ? {} : { id: { in: ctx.unitIds } }) },
      select: { id: true, number: true, title: true, area: true, residentsCount: true, fixedCharge: true },
    }),
    ctx.isStaff ? prisma.fund.findMany({ where: { buildingId: b, isArchived: false }, select: { id: true, name: true, isDefault: true }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }) : Promise.resolve([]),
    prisma.category.findMany({ where: { buildingId: b, isArchived: false }, select: { id: true, name: true, kind: true, systemKey: true }, orderBy: { createdAt: "asc" } }),
    prisma.block.findMany({ where: { buildingId: b }, select: { id: true, number: true, title: true }, orderBy: { number: "asc" } }),
  ]);
  units.sort((a, c) => a.number.localeCompare(c.number, "fa", { numeric: true }));
  return {
    units: units.map((u) => ({ id: u.id, number: u.number, title: u.title, area: u.area.toString(), residentsCount: u.residentsCount, fixedCharge: u.fixedCharge.toString() })),
    funds,
    expenseCategories: categories.filter((c) => c.kind === "EXPENSE"),
    incomeCategories: categories.filter((c) => c.kind === "INCOME"),
    blocks,
    currencyUnit: ctx.building.currencyUnit,
    kind: ctx.building.kind,
    canWrite: ctx.access.canWrite,
  };
}

export type Lookups = Awaited<ReturnType<typeof formLookups>>;

/** Global search for staff: units, unit contacts and the phone book. */
export async function searchBuilding(ctx: BuildingContext, q: string) {
  const b = ctx.building.id;
  const term = q.trim().slice(0, 50);
  if (!term) return [];
  const [units, contacts, phonebook] = await Promise.all([
    prisma.unit.findMany({ where: { buildingId: b, OR: [{ number: { contains: term } }, { title: { contains: term, mode: "insensitive" } }] }, take: 8 }),
    prisma.unitContact.findMany({ where: { unit: { buildingId: b }, OR: [{ name: { contains: term, mode: "insensitive" } }, { mobile: { contains: term } }] }, include: { unit: true }, take: 8 }),
    prisma.contact.findMany({ where: { buildingId: b, OR: [{ name: { contains: term, mode: "insensitive" } }, { phone: { contains: term } }] }, take: 5 }),
  ]);
  return [
    ...units.map((u) => ({ type: "unit" as const, id: u.id, title: `واحد ${u.number}${u.title ? ` — ${u.title}` : ""}`, subtitle: "صورت وضعیت واحد", href: `/b/${b}/statement?unit=${u.id}` })),
    ...contacts.map((c) => ({ type: "contact" as const, id: c.id, title: c.name, subtitle: `واحد ${c.unit.number} — ${c.mobile}`, href: `/b/${b}/statement?unit=${c.unitId}` })),
    ...phonebook.map((c) => ({ type: "phonebook" as const, id: c.id, title: c.name, subtitle: `${c.category ?? "دفترچه تماس"} — ${c.phone}`, href: `/b/${b}/contacts?q=${encodeURIComponent(c.name)}` })),
  ];
}
