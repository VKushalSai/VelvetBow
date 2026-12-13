import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { adminDb } from "@/lib/supabase/admin";
import { sendWhatsApp } from "@/lib/whatsapp";
import { loadOrder, basketName } from "@/lib/orders";
import { prettyDate, todayIST } from "@/lib/dates";
import { rupees } from "@/lib/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Runs hourly (vercel.json). Expires stale requests and unpaid orders,
// starts prepping for orders paid early, and sends payment reminders once a day.
export async function GET(req: NextRequest) {
  const secret = env().CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const db = adminDb();
  const { data: changed, error } = await db.rpc("run_order_housekeeping");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  for (const row of (changed ?? []) as { order_id: number; ref: string; new_status: string }[]) {
    const o = await loadOrder(row.order_id);
    if (!o) continue;
    const name = o.customers.name.split(" ")[0];
    if (row.new_status === "expired" && o.accepted_at) {
      await sendWhatsApp(o.customers.phone, "vb_expired_unpaid", [name, o.ref, env().NEXT_PUBLIC_SITE_URL], o.id);
    } else if (row.new_status === "expired") {
      await sendWhatsApp(o.customers.phone, "vb_order_declined", [name, prettyDate(o.delivery_date), o.ref, env().NEXT_PUBLIC_SITE_URL], o.id);
    } else if (row.new_status === "prepping") {
      await sendWhatsApp(o.customers.phone, "vb_prepping", [o.ref, o.recipient_name], o.id);
    }
  }

  // Reminders at about 10am India time
  const hourIST = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()));
  let reminders = 0;
  if (hourIST === 10) {
    const { data: due } = await db.from("payment_reminders").select("id");
    for (const r of (due ?? []) as { id: number }[]) {
      const o = await loadOrder(r.id);
      if (!o || !o.payment_link_url) continue;
      const amount = o.total_paise; // already net of any store credit
      await sendWhatsApp(o.customers.phone, "vb_payment_reminder",
        [o.customers.name.split(" ")[0], rupees(amount), `${basketName(o)} (${o.ref})`, o.pay_by === todayIST() ? "today" : prettyDate(o.pay_by!), o.payment_link_url], o.id);
      reminders++;
    }
  }
  return NextResponse.json({ ok: true, changed: changed?.length ?? 0, reminders });
}
