import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { adminDb } from "@/lib/supabase/admin";
import { basketName, loadOrderByToken } from "@/lib/orders";
import { getSettings } from "@/lib/catalog";
import { cancellationTerms } from "@/lib/pricing";
import { rupees } from "@/lib/money";
import { testPaymentsAllowed } from "@/lib/razorpay";
import { prettyDate, prettyDateTime } from "@/lib/dates";
import { SiteHeader } from "@/components/SiteHeader";
import { WHATSAPP_LINK, TEL_LINK, BUSINESS_PHONE_DISPLAY } from "@/lib/public-env";
import { CancelBox, ChangeBox, RateBox } from "./TrackActions";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STEPS = [["requested", "Requested"], ["accepted", "Confirmed"], ["prepping", "Prepping"], ["arranging", "Arranging"], ["shipping", "On the way"], ["delivered", "Delivered"]] as const;

export default async function TrackPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const o = await loadOrderByToken(token);
  if (!o) notFound();
  const db = adminDb();
  const [{ data: events }, { data: fb }, settings] = await Promise.all([
    db.from("order_events").select("to_status, created_at").eq("order_id", o.id).order("created_at"),
    db.from("feedback").select("rating").eq("order_id", o.id).maybeSingle(),
    getSettings(),
  ]);
  const when = new Map((events ?? []).map((e) => [e.to_status as string, e.created_at as string]));
  const closed = ["declined", "expired", "cancelled"].includes(o.status);
  const at = STEPS.findIndex(([k]) => k === o.status);
  const paid = Boolean(o.paid_at);
  const terms = cancellationTerms(o.status, paid, o.total_paise, { cash: settings.prepping_refund_pct, credit: settings.prepping_credit_pct });
  const name = o.customers.name.split(" ")[0];

  const headline: Record<string, string> = {
    requested: sp.new ? `Thank you, ${name}. We'll be in touch.` : "Your request is with us",
    accepted: paid ? `Paid. We begin on ${prettyDate(o.pay_by!)}` : `Confirmed for ${prettyDate(o.delivery_date)}`,
    prepping: "We're sourcing your basket", arranging: "Your basket is being arranged", shipping: `On its way to ${o.recipient_name}`,
    delivered: "Delivered with love", declined: "We're fully booked that day", expired: closed && o.accepted_at ? "This order was released" : "We couldn't confirm in time",
    cancelled: "This order was cancelled",
  };
  const body: Record<string, string> = {
    requested: "We read every request ourselves. Within 48 hours you'll get a WhatsApp message confirming your date, with a secure link to pay. Nothing has been charged.",
    accepted: paid ? "Thank you. Your payment is in, and we'll start sourcing the freshest pieces closer to the day." : `Your date is reserved. Please pay by ${prettyDate(o.pay_by!)} so we can begin sourcing. If it isn't paid by then, the date is released.`,
    prepping: `Payment received. We're choosing the freshest fruit and flowers for ${o.recipient_name}'s basket.`,
    arranging: "Everything is in. If you'd like to swap or add anything, now is the time.",
    shipping: "It's out for delivery and will be with them soon.",
    delivered: `${o.recipient_name} has their basket. We'd love to know what you thought.`,
    declined: "Nothing was charged. Please choose another date and we'll do our best to make it.",
    expired: "Nothing was charged. You're welcome to send a new request.",
    cancelled: o.close_reason ?? "",
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 md:px-6">
        <p className="text-[13px] uppercase tracking-[.16em] text-mauve">Order {o.ref} · for {o.recipient_name}</p>
        <h1 className="mt-2 font-display text-[38px] leading-tight text-plum md:text-[52px]">{headline[o.status]}</h1>

        {!closed && (
          <ol aria-label="Order progress" className="mt-6 grid grid-cols-6 gap-1.5">
            {STEPS.map(([k, label], i) => (
              <li key={k} className="min-w-0">
                <div className={`h-1.5 rounded-full ${i <= at ? "bg-plum" : "bg-line"}`} />
                <p className={`mt-2 truncate text-[12px] md:text-[14px] ${i === at ? "font-medium text-plum" : i < at ? "text-ink" : "text-faint"}`}>{label}</p>
                {when.get(k) && i <= at && <p className="hidden text-[12px] text-faint md:block">{prettyDateTime(when.get(k)!)}</p>}
              </li>
            ))}
          </ol>
        )}

        <div className="mt-6 grid gap-5 md:grid-cols-[1fr_340px]">
          <section className="flex flex-col gap-5 rounded-3xl border border-line bg-white p-5">
            <p className="text-[17px] leading-relaxed text-muted">{body[o.status]}</p>

            {o.status === "accepted" && !paid && o.payment_link_url && (
              testPaymentsAllowed() && o.payment_link_url.includes("plink_dev_") ? (
                <div>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" disabled className="btn btn-primary w-full opacity-40 md:w-auto">Pay {rupees(o.total_paise)} securely</button>
                    <a href={o.payment_link_url} className="btn w-full border-2 border-dashed border-[#B8741A] bg-[#FFF4E0] text-[#8A5410] md:w-auto">Test pay · no money moves</a>
                  </div>
                  <p className="mt-2 text-[13px] text-faint">Testing only: real payments are switched off. Tap Test pay to pretend you paid and see what happens next.</p>
                </div>
              ) : (
              <div>
                <a href={o.payment_link_url} className="btn btn-primary w-full md:w-auto">Pay {rupees(o.total_paise)} securely</a>
                <p className="mt-2 text-[13px] text-faint">UPI, cards and net banking through Razorpay.</p>
              </div>
              )
            )}
            {o.status === "arranging" && <ChangeBox token={token} />}
            {o.status === "delivered" && !fb && <RateBox token={token} />}
            {o.status === "delivered" && fb && <p className="text-[16px] text-plum">Thank you for rating us {fb.rating} out of 5.</p>}
            {terms.allowed && !closed && (
              <CancelBox token={token} freeCancel={o.status !== "prepping"}
                options={terms.options.map((x) => ({ kind: x.kind, label: x.label, amountLabel: rupees(x.amount) }))} />
            )}
            <p className="border-t border-line pt-4 text-[15px] text-muted">Questions? <a href={WHATSAPP_LINK} className="text-plum underline">WhatsApp us</a> or <a href={TEL_LINK} className="text-plum underline">call {BUSINESS_PHONE_DISPLAY}</a>.</p>
          </section>

          <aside className="overflow-hidden rounded-3xl border border-line bg-white">
            {o.presets?.image_url && <div className="relative aspect-[16/10]"><Image src={o.presets.image_url} alt="" fill sizes="340px" className="object-cover" /></div>}
            <dl className="flex flex-col gap-1.5 p-5 text-[15px] text-muted">
              <dt className="sr-only">Basket</dt><dd className="font-display text-[24px] font-semibold text-ink">{basketName(o)}</dd>
              <dd>{o.basket_sizes.name} · {rupees(o.total_paise)}{o.credit_used_paise ? ` (after ${rupees(o.credit_used_paise)} credit)` : ""}</dd>
              <dd>Delivery: {prettyDate(o.delivery_date)}{o.delivery_slot ? `, ${o.delivery_slot}` : ""}</dd>
              <dd>To: {o.recipient_name}, {o.pincode}</dd>
              {o.card_message && <dd className="mt-2 italic text-ink">“{o.card_message}”</dd>}
            </dl>
          </aside>
        </div>
      </main>
    </>
  );
}
