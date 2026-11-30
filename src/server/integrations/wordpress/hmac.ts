import { createHmac, timingSafeEqual } from "node:crypto";

export const SIGNATURE_HEADER = "x-wpb-signature";
export const TIMESTAMP_HEADER = "x-wpb-timestamp";
export const MAX_SKEW_SECONDS = 300;

/** Signature = "v1=" + hex(HMAC-SHA256(secret, `${timestamp}.${rawBody}`)) */
export function sign(secret: string, timestamp: number | string, rawBody: string): string {
  return "v1=" + createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

export type VerifyResult = { ok: true } | { ok: false; reason: "missing" | "bad_timestamp" | "stale" | "bad_signature" | "not_configured" };

/** Secrets may be comma-separated to allow zero-downtime rotation. */
export function verifySignature(opts: {
  secrets: string | undefined;
  timestamp: string | null;
  signature: string | null;
  rawBody: string;
  now?: number;
}): VerifyResult {
  const secrets = (opts.secrets ?? "").split(",").map((s) => s.trim()).filter((s) => s.length >= 16);
  if (secrets.length === 0) return { ok: false, reason: "not_configured" };
  if (!opts.timestamp || !opts.signature) return { ok: false, reason: "missing" };
  if (!/^\d{9,11}$/.test(opts.timestamp)) return { ok: false, reason: "bad_timestamp" };
  const now = Math.floor((opts.now ?? Date.now()) / 1000);
  if (Math.abs(now - Number(opts.timestamp)) > MAX_SKEW_SECONDS) return { ok: false, reason: "stale" };
  const given = Buffer.from(opts.signature);
  for (const secret of secrets) {
    const expected = Buffer.from(sign(secret, opts.timestamp, opts.rawBody));
    if (expected.length === given.length && timingSafeEqual(expected, given)) return { ok: true };
  }
  return { ok: false, reason: "bad_signature" };
}
