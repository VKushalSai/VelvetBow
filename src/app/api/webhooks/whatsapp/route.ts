import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { validHmac } from "@/lib/signatures";
import { adminDb } from "@/lib/supabase/admin";
import { submitFeedback } from "@/lib/orders";

export const runtime = "nodejs";

// Meta's one-time subscription check
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (p.get("hub.mode") === "subscribe" && env().WHATSAPP_VERIFY_TOKEN && p.get("hub.verify_token") === env().WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("forbidden", { status: 403 });
}

type Msg = { id: string; from: string; type: string; text?: { body: string }; button?: { text: string }; interactive?: { button_reply?: { title: string } } };
type Status = { id: string; status: "sent" | "delivered" | "read" | "failed" };

// Incoming replies and delivery receipts. A reply of 1–5 after a delivery is saved as the rating.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!validHmac(raw, req.headers.get("x-hub-signature-256"), env().WHATSAPP_APP_SECRET, "sha256=")) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }
  const body = JSON.parse(raw);
  const db = adminDb();

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      for (const s of (value.statuses ?? []) as Status[]) {
        await db.from("notifications").update({ status: s.status }).eq("provider_message_id", s.id);
      }
      for (const m of (value.messages ?? []) as Msg[]) {
        const { error: dup } = await db.from("webhook_events").insert({ provider: "whatsapp", event_id: m.id, event_type: m.type, payload: m });
        if (dup) continue;
        const text = (m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? "").trim();
        const rating = /^[1-5](\s*(stars?|⭐+))?$/i.test(text) ? Number(text[0]) : null;
        if (!rating) continue;
        const { data: customer } = await db.from("customers").select("id").eq("phone", "+" + m.from.replace(/^\+/, "")).maybeSingle();
        if (!customer) continue;
        const since = new Date(Date.now() - 14 * 86400_000).toISOString();
        const { data: orders } = await db.from("orders").select("id, feedback(order_id)")
          .eq("customer_id", customer.id).eq("status", "delivered").gte("delivered_at", since)
          .order("delivered_at", { ascending: false }).limit(3);
        const target = (orders ?? []).find((o: { feedback: unknown }) => !o.feedback || (Array.isArray(o.feedback) && o.feedback.length === 0));
        if (target) await submitFeedback(target.id, rating, "");
      }
    }
  }
  return NextResponse.json({ ok: true });
}
