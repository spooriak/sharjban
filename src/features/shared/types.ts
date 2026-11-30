import type { CurrencyUnit } from "@/lib/money";
import type { BuildingKind } from "@/generated/prisma/enums";

export interface UnitOption { id: string; number: string; title: string | null; area: string; residentsCount: number; fixedCharge: string }
export interface FundOption { id: string; name: string; isDefault: boolean }
export interface CategoryOption { id: string; name: string; systemKey?: string | null }
export interface LookupsDTO {
  units: UnitOption[];
  funds: FundOption[];
  expenseCategories: CategoryOption[];
  incomeCategories: CategoryOption[];
  blocks: { id: string; number: number; title: string | null }[];
  currencyUnit: CurrencyUnit;
  kind: BuildingKind;
  canWrite: boolean;
}
export const unitLabel = (u: { number: string; title: string | null }) => `واحد ${u.number}${u.title ? ` (${u.title})` : ""}`;
