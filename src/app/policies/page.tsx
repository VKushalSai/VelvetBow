import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { getSettings } from "@/lib/catalog";
import { BUSINESS_PHONE_DISPLAY } from "@/lib/public-env";

export const metadata: Metadata = { title: "Policies" };
export const dynamic = "force-dynamic"; // data is cached in getCatalog()

// Plain-language policies. Razorpay asks for these to be published. Have them checked before launch.
export default async function Policies() {
  const s = await getSettings();
  return (
    <>
      <SiteHeader back={{ href: "/", label: "Home" }} />
      <main className="mx-auto max-w-2xl px-4 py-8 text-[16px] leading-relaxed text-muted [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-[28px] [&_h2]:text-plum">
        <h1 className="font-display text-[40px] text-plum">Policies</h1>
        <h2>Ordering</h2>
        <p>Every basket is made to order. You send a request; we confirm it personally within {s.respond_within_hours} hours. Nothing is charged until we confirm. Online orders need at least {s.min_lead_days} days; for anything sooner, call {BUSINESS_PHONE_DISPLAY}.</p>
        <h2>Payment</h2>
        <p>When we confirm, we send a secure Razorpay payment link. Payment is due {s.pay_before_prep_days} days before delivery, when we start sourcing. If it isn&apos;t paid by then, the date is released and nothing is charged.</p>
        <h2>Cancellations and refunds</h2>
        <ul className="list-disc pl-5">
          <li>Before you pay: cancel any time, nothing is charged.</li>
          <li>Paid, before prepping starts: full refund.</li>
          <li>While we&apos;re prepping: {s.prepping_refund_pct}% refund, or {s.prepping_credit_pct}% as store credit.</li>
          <li>Once arranging begins: no cancellation. You can still ask for changes; anything added is charged separately.</li>
        </ul>
        <p className="mt-3">Refunds go back to your original payment method, usually within 5–7 working days.</p>
        <h2>Fresh produce</h2>
        <p>Fruit and flowers follow the season. We may swap an item for one of equal or higher value, and we&apos;ll tell you if we do.</p>
        <h2>Privacy</h2>
        <p>We keep your name, phone number, email and the delivery details only to make and deliver your basket and send you updates on WhatsApp and email. We don&apos;t sell or share them. Card and UPI details are handled by Razorpay and never reach us. To have your details removed, message us.</p>
      </main>
      <SiteFooter />
    </>
  );
}
