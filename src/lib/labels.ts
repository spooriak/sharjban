// Persian labels for enums and shared UI vocabulary (single place for localization).
export const ROLE_LABEL = {
  ADMIN: "مدیر ساختمان",
  ACCOUNTANT: "حسابدار",
  BOARD_MEMBER: "عضو هیئت مدیره",
  OWNER: "مالک",
  TENANT: "مستاجر",
  RESIDENT: "ساکن",
} as const;

export const DIVISION_METHOD_LABEL = {
  EQUAL: "مساوی بین واحدها",
  EQUAL_OCCUPIED: "مساوی بین واحدهای پر",
  BY_AREA: "به نسبت متراژ",
  BY_PERSONS: "به نسبت نفرات",
  AREA_AND_PERSONS: "ترکیب متراژ و نفرات",
  UNIT_DEFAULT: "شارژ پیش‌فرض واحد",
  FIXED_PER_UNIT: "مبلغ ثابت برای هر واحد",
  MANUAL: "دستی",
} as const;

export const PAYER_LABEL = { RESIDENT: "ساکن", OWNER: "مالک" } as const;

export const CONTACT_RELATION_LABEL = { OWNER: "مالک", TENANT: "مستاجر", OWNER_RESIDENT: "ساکن و مالک" } as const;

export const PAYMENT_METHOD_LABEL = {
  CASH: "نقدی",
  CARD: "کارت به کارت",
  TRANSFER: "واریز / انتقال بانکی",
  CHEQUE: "چک",
  ONLINE: "پرداخت آنلاین",
  OTHER: "سایر",
} as const;

export const PAYMENT_STATUS_LABEL = {
  PENDING: "در انتظار تایید",
  APPROVED: "تایید شده",
  REJECTED: "رد شده",
  VOIDED: "باطل شده",
} as const;

export const FUND_TYPE_LABEL = { CASH: "صندوق نقدی", BANK: "حساب بانکی" } as const;

export const LEDGER_SOURCE_LABEL = {
  OPENING: "مانده اولیه",
  CHARGE: "بدهی",
  PAYMENT: "پرداختی",
  EXPENSE: "هزینه",
  INCOME: "درآمد",
  TRANSFER: "انتقال بین صندوق‌ها",
  PAYOUT: "پرداخت به واحد",
  ADJUSTMENT: "اصلاحیه",
} as const;

export const SUBSCRIPTION_STATUS_LABEL = {
  ACTIVE: "فعال",
  TRIAL: "آزمایشی",
  EXPIRED: "منقضی شده",
  CANCELLED: "لغو شده",
  SUSPENDED: "معلق",
} as const;

export const SUBSCRIPTION_PAYMENT_STATUS_LABEL = {
  PAID: "پرداخت شده",
  PENDING: "در انتظار پرداخت",
  FAILED: "ناموفق",
  REFUNDED: "بازپرداخت شده",
  NONE: "—",
} as const;

export const VEHICLE_TYPE_LABEL = { CAR: "پلاک ماشین", MOTORCYCLE: "پلاک موتور" } as const;

export const RESERVATION_STATUS_LABEL = {
  PENDING: "در انتظار بررسی",
  APPROVED: "تایید شده",
  REJECTED: "رد شده",
  CANCELLED: "لغو شده",
} as const;

export const AUDIT_ACTION_LABEL: Record<string, string> = {
  create: "ایجاد",
  update: "ویرایش",
  void: "ابطال",
  delete: "حذف",
  approve: "تایید",
  reject: "رد",
  import: "ورود از اکسل",
};

/** Plate letters used on Iranian car plates. */
export const PLATE_LETTERS = ["الف", "ب", "پ", "ت", "ث", "ج", "د", "ز", "س", "ش", "ص", "ط", "ع", "ف", "ق", "ک", "گ", "ل", "م", "ن", "و", "ه", "ی", "معلولین", "D", "S"] as const;
