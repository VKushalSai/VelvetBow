import "server-only";
import { env } from "@/lib/env";

const API = "https://api.razorpay.com/v1";

export function razorpayConfigured(): boolean {
  const e = env();
  return Boolean(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET);
}

// Fake payments (no money moves) are allowed only when Razorpay keys are NOT set
// and TEST_PAYMENTS=true is set on purpose (always in local dev). Setting real keys switches this off.
export function testPaymentsAllowed(): boolean {
  if (razorpayConfigured()) return false;
  return process.env.NODE_ENV !== "production" || process.env.TEST_PAYMENTS === "true";
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const e = env();
  const res = await fetch(API + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(`${e.RAZORPAY_KEY_ID}:${e.RAZORPAY_KEY_SECRET}`).toString("base64"),
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Razorpay ${path} failed: ${res.status} ${JSON.stringify(json?.error ?? json)}`);
  return json as T;
}

export type PaymentLink = { id: string; short_url: string; status: string };

// Hosted payment page (UPI, cards, net banking). The customer is never asked
// for card details on our site, and no Razorpay script runs here.
export async function createPaymentLink(input: {
  amountPaise: number; reference: string; description: string; expireBy: Date;
  customer: { name: string; phone: string; email?: string | null };
  callbackUrl: string; notes: Record<string, string>;
}): Promise<PaymentLink> {
  if (!razorpayConfigured()) {
    if (!testPaymentsAllowed()) throw new Error("Razorpay keys are not set.");
    // Test mode without keys: a fake link that /dev/pay can "pay".
    const id = "plink_dev_" + Math.random().toString(36).slice(2, 10);
    return { id, short_url: `${env().NEXT_PUBLIC_SITE_URL}/dev/pay?link=${id}`, status: "created" };
  }
  return call<PaymentLink>("/payment_links", {
    amount: input.amountPaise,
    currency: "INR",
    accept_partial: false,
    expire_by: Math.floor(input.expireBy.getTime() / 1000),
    reference_id: input.reference,
    description: input.description,
    customer: { name: input.customer.name, contact: input.customer.phone, email: input.customer.email ?? undefined },
    notify: { sms: false, email: false }, // we message customers ourselves on WhatsApp
    reminder_enable: false,
    notes: input.notes,
    callback_url: input.callbackUrl,
    callback_method: "get",
  });
}

export async function refundPayment(paymentId: string, amountPaise: number, notes: Record<string, string>) {
  if (!razorpayConfigured()) {
    if (!testPaymentsAllowed()) throw new Error("Razorpay keys are not set.");
    return { id: "rfnd_dev_" + Math.random().toString(36).slice(2, 10), status: "processed" };
  }
  return call<{ id: string; status: string }>(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    amount: amountPaise, speed: "normal", notes,
  });
}
