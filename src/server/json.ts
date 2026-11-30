/** Recursively convert bigint/Decimal/Date to JSON-safe values. */
export function toJsonSafe(value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(toJsonSafe);
  if (typeof value === "object") {
    // Prisma Decimal
    const v = value as { toFixed?: unknown; constructor?: { name?: string } };
    if (typeof v.toFixed === "function" && v.constructor?.name?.includes("Decimal")) return String(value);
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(value)) out[k] = toJsonSafe(val);
    return out;
  }
  return value;
}
