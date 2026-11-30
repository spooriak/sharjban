// Plan entitlements. WordPress plan IDs are mapped to these codes through WP_PLAN_MAP.
export type PlanCode = "free" | "basic" | "advanced";

export type Feature =
  | "attachments"
  | "history"
  | "documents"
  | "polls"
  | "commonAreas"
  | "excelImport"
  | "recurringCharges"
  | "penalties"
  | "incomes"
  | "funds"
  | "members";

export const PLAN_LABEL: Record<PlanCode, string> = { free: "رایگان", basic: "پایه", advanced: "پیشرفته" };

const FREE: Feature[] = [];
const BASIC: Feature[] = [
  "attachments", "history", "documents", "polls", "excelImport", "recurringCharges",
  "penalties", "incomes", "funds", "members",
];
const ADVANCED: Feature[] = [...BASIC, "commonAreas"];

export const PLAN_FEATURES: Record<PlanCode, ReadonlySet<Feature>> = {
  free: new Set(FREE),
  basic: new Set(BASIC),
  advanced: new Set(ADVANCED),
};

export const FEATURE_LABEL: Record<Feature, string> = {
  attachments: "پیوست و بایگانی",
  history: "تاریخچه عملکردها",
  documents: "اسناد ساختمان",
  polls: "نظرسنجی",
  commonAreas: "مدیریت مشاعات",
  excelImport: "ثبت دریافتی‌ها از اکسل",
  recurringCharges: "شارژ دوره‌ای خودکار",
  penalties: "مدیریت خوش‌حسابی و جریمه",
  incomes: "مدیریت درآمد",
  funds: "مدیریت صندوق و انتقال بین حساب‌ها",
  members: "مدیریت دسترسی کاربران",
};

export function isPlanCode(v: string): v is PlanCode {
  return v === "free" || v === "basic" || v === "advanced";
}

export function planHasFeature(plan: string, feature: Feature): boolean {
  return isPlanCode(plan) ? PLAN_FEATURES[plan].has(feature) : false;
}
