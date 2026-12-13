import { createHmac, timingSafeEqual } from "node:crypto";

// Constant-time HMAC-SHA256 check used for Razorpay and WhatsApp webhooks.
export function validHmac(rawBody: string, signature: string | null, secret: string, prefix = ""): boolean {
  if (!signature || !secret) return false;
  const expected = prefix + createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
