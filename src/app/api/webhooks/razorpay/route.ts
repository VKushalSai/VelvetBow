import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { validHmac } from "@/lib/signatures";
import { adminDb } from "@/lib/supabase/admin";
import { recordPayment } from "@/lib/orders";

export const runtime = "nodejs";

// Razorpay → us. Nothing is trusted until the signature matches.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!validHmac(raw, req.headers.get("x-razorpay-signature"), env().RAZORPAY_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }
  const event = JSON.parse(raw);
  const eventId = req.headers.get("x-razorpay-event-id") ?? `${event.event}:${event.created_at}:${event.payload?.payment?.entity?.id ?? ""}`;

  // Store once; a replay of the same event is acknowledged and ignored.
  const db = adminDb();
  const { error: dup } = await db.from("webhook_events").insert({ provider: "razorpay", event_id: eventId, event_type: event.event, payload: event });
  if (dup?.code === "23505") return NextResponse.json({ ok: true, duplicate: true });

  try {
    if (event.event === "payment_link.paid") {
      const link = event.payload.payment_link.entity;
      const payment = event.payload.payment.entity;
      await recordPayment(link.id, payment.id, payment.amount);
    } else if (event.event === "refund.processed" || event.event === "refund.failed") {
      const refund = event.payload.refund.entity;
      await db.from("refunds").update({ status: event.event === "refund.processed" ? "processed" : "failed" }).eq("provider_refund_id", refund.id);
    }
    await db.from("webhook_events").update({ processed_at: new Date().toISOString() }).eq("provider", "razorpay").eq("event_id", eventId);
  } catch (err) {
    console.error("razorpay webhook", err);
    // Let Razorpay retry: remove our record so the retry is processed.
    await db.from("webhook_events").delete().eq("provider", "razorpay").eq("event_id", eventId);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
