// Centralized application errors. Messages are user-facing Persian text.
export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "SUBSCRIPTION_READ_ONLY"
  | "FEATURE_NOT_IN_PLAN"
  | "PERIOD_LOCKED"
  | "RATE_LIMITED"
  | "BAD_REQUEST"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  CONFLICT: 409,
  SUBSCRIPTION_READ_ONLY: 403,
  FEATURE_NOT_IN_PLAN: 403,
  PERIOD_LOCKED: 409,
  RATE_LIMITED: 429,
  BAD_REQUEST: 400,
  INTERNAL: 500,
};

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "لطفاً وارد حساب کاربری خود شوید.",
  FORBIDDEN: "شما دسترسی لازم برای این عملیات را ندارید.",
  NOT_FOUND: "مورد درخواستی یافت نشد.",
  VALIDATION: "اطلاعات وارد شده معتبر نیست.",
  CONFLICT: "این عملیات با اطلاعات موجود تداخل دارد.",
  SUBSCRIPTION_READ_ONLY: "اشتراک شما فعال نیست؛ امکان ثبت یا ویرایش اطلاعات وجود ندارد.",
  FEATURE_NOT_IN_PLAN: "پلن شما قابلیت استفاده از این ویژگی را ندارد.",
  PERIOD_LOCKED: "این دوره مالی بسته شده است و امکان تغییر اسناد آن وجود ندارد.",
  RATE_LIMITED: "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
  BAD_REQUEST: "درخواست نامعتبر است.",
  INTERNAL: "خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید.",
};

export class AppError extends Error {
  readonly status: number;
  constructor(
    public readonly code: ErrorCode,
    message?: string,
    public readonly details?: unknown,
  ) {
    super(message ?? DEFAULT_MESSAGE[code]);
    this.name = "AppError";
    this.status = STATUS[code];
  }
}

export const notFound = (msg?: string) => new AppError("NOT_FOUND", msg);
export const forbidden = (msg?: string) => new AppError("FORBIDDEN", msg);
export const conflict = (msg: string) => new AppError("CONFLICT", msg);
export const validation = (msg: string, details?: unknown) => new AppError("VALIDATION", msg, details);
