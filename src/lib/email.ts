import "server-only";
import { env } from "@/lib/env";
import { adminDb } from "@/lib/supabase/admin";

export async function sendEmail(to: string, subject: string, html: string, orderId?: number) {
  const e = env();
  const db = adminDb();
  const { data: row } = await db.from("notifications")
    .insert({ order_id: orderId ?? null, channel: "email", template: subject, to_address: to, body: html.replace(/<[^>]+>/g, " ").slice(0, 2000) })
    .select("id").single();
  if (!e.RESEND_API_KEY) {
    console.info(`[email:log-only] to ${to}: ${subject}`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.EMAIL_FROM, to, subject, html }),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(JSON.stringify(json));
    await db.from("notifications").update({ status: "sent", sent_at: new Date().toISOString(), provider_message_id: json?.id ?? null }).eq("id", row?.id);
  } catch (err) {
    await db.from("notifications").update({ status: "failed", error: String(err).slice(0, 500) }).eq("id", row?.id);
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// The bill. Plain, readable on a phone, no images to block.
export function billHtml(o: {
  ref: string; customer: string; basket: string; deliveryDate: string; recipient: string;
  lines: { label: string; amount: string }[]; total: string; paidOn: string; paymentId: string; trackUrl: string;
}) {
  const rows = o.lines.map((l) => `<tr><td style="padding:6px 0">${esc(l.label)}</td><td style="padding:6px 0;text-align:right">${esc(l.amount)}</td></tr>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#FBF7F2;font-family:Helvetica,Arial,sans-serif;color:#2B1A30">
<div style="max-width:520px;margin:0 auto;padding:28px 22px">
<p style="margin:0;color:#8A5A7A;font-size:12px;letter-spacing:2px;text-transform:uppercase">The Velvet Bow · Curated Signature Hampers</p>
<h1 style="margin:10px 0 4px;font-family:Georgia,serif;font-weight:normal;color:#4E1A63;font-size:28px">Thank you, ${esc(o.customer)}</h1>
<p style="margin:0 0 20px;font-size:15px">Here is your bill for order ${esc(o.ref)}.</p>
<div style="background:#fff;border-radius:14px;padding:18px 18px 8px">
<p style="margin:0 0 4px;font-size:15px"><strong>${esc(o.basket)}</strong></p>
<p style="margin:0 0 12px;font-size:14px;color:#5A4A5F">For ${esc(o.recipient)} · ${esc(o.deliveryDate)}</p>
<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
<tr><td style="padding:10px 0;border-top:1px solid #EDE2EA"><strong>Total paid</strong></td><td style="padding:10px 0;border-top:1px solid #EDE2EA;text-align:right"><strong>${esc(o.total)}</strong></td></tr></table>
<p style="margin:6px 0 10px;font-size:12px;color:#8A7A8F">Paid ${esc(o.paidOn)} · Razorpay ref ${esc(o.paymentId)}</p></div>
<p style="margin:20px 0"><a href="${esc(o.trackUrl)}" style="background:#4E1A63;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:15px">Track your order</a></p>
<p style="font-size:12px;color:#8A7A8F">Cancellation: full refund before prepping starts; 75% refund or 100% store credit while prepping; no cancellation once arranging begins.</p>
</div></body></html>`;
}
