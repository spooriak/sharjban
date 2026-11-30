/* Product-line vocabulary. Residential (مسکونی) and commercial (تجاری) complexes share one
 * financial engine; only the words, defaults and some modules differ. Keep every kind-dependent
 * label here so pages never hard-code "ساختمان" / "واحد" for a commercial complex. */
import type { BuildingKind } from "@/generated/prisma/enums";

export interface Terms {
  kindLabel: string;
  /** ساختمان / مجتمع تجاری */
  building: string;
  /** واحد / واحد تجاری */
  unit: string;
  units: string;
  /** ساکن / بهره‌بردار */
  occupant: string;
  occupants: string;
  /** نفرات (residents count) / پرسنل */
  persons: string;
  /** شارژ / شارژ و حق مشاع */
  charge: string;
  /** مشاعات (common areas) */
  commonAreas: string;
  defaultFund: string;
}

export const TERMS: Record<BuildingKind, Terms> = {
  RESIDENTIAL: {
    kindLabel: "مسکونی",
    building: "ساختمان",
    unit: "واحد",
    units: "واحدها",
    occupant: "ساکن",
    occupants: "ساکنین",
    persons: "تعداد نفرات",
    charge: "شارژ",
    commonAreas: "مشاعات",
    defaultFund: "صندوق ساختمان",
  },
  COMMERCIAL: {
    kindLabel: "تجاری",
    building: "مجتمع تجاری",
    unit: "واحد تجاری",
    units: "واحدهای تجاری",
    occupant: "بهره‌بردار",
    occupants: "بهره‌برداران",
    persons: "تعداد پرسنل",
    charge: "شارژ",
    commonAreas: "مشاعات و فضاهای مشترک",
    defaultFund: "صندوق مجتمع",
  },
};

export const BUILDING_KINDS: { value: BuildingKind; label: string; hint: string }[] = [
  { value: "RESIDENTIAL", label: "مسکونی", hint: "آپارتمان و مجتمع مسکونی: ساکنین، مالک و مستأجر" },
  { value: "COMMERCIAL", label: "تجاری", hint: "پاساژ، مجتمع تجاری و اداری: واحدهای تجاری، کسبه و بهره‌برداران" },
];

export const termsFor = (kind: BuildingKind | null | undefined): Terms => TERMS[kind ?? "RESIDENTIAL"];

/** Common activity types (صنف) offered in the commercial unit form; free text is also accepted. */
export const COMMERCIAL_ACTIVITIES = [
  "پوشاک", "کیف و کفش", "طلا و جواهر", "موبایل و لوازم دیجیتال", "لوازم خانگی", "آرایشی و بهداشتی",
  "رستوران و فست‌فود", "کافه", "سوپرمارکت", "داروخانه", "دفتر اداری", "مطب و کلینیک", "بانک", "خدمات",
];

const COMMERCIAL_ROLE_LABEL: Record<string, string> = {
  ADMIN: "مدیر مجتمع",
  ACCOUNTANT: "حسابدار",
  BOARD_MEMBER: "عضو هیئت مدیره",
  OWNER: "مالک",
  TENANT: "مستأجر",
  RESIDENT: "بهره‌بردار",
};

/** Role label for the building kind (e.g. "مدیر ساختمان" vs "مدیر مجتمع"). */
export function roleLabel(role: string, kind: BuildingKind | null | undefined, residential: Record<string, string>): string {
  return (kind === "COMMERCIAL" ? COMMERCIAL_ROLE_LABEL[role] : residential[role]) ?? role;
}
