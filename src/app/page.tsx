import Image from "next/image";
import Link from "next/link";
import { getCatalog, getSettings } from "@/lib/catalog";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { TEL_LINK, BUSINESS_PHONE_DISPLAY } from "@/lib/public-env";
import { HamperGrid } from "./HamperGrid";
import { saleFor } from "@/lib/sale";
import type { Offer } from "@/lib/pricing";
import { EnquiryForm } from "./EnquiryForm";

export const dynamic = "force-dynamic"; // data is cached in getCatalog()

const STEPS = [
  ["Request your basket", "Choose a hamper or build one, pick a date at least 7 days away, and write your card message."],
  ["We confirm it personally", "Within 48 hours you'll hear from us on WhatsApp. Nothing is charged yet."],
  ["Pay to begin", "A secure payment link comes with the confirmation. It's due when we start sourcing."],
  ["Delivered on your day", "Follow every stage on WhatsApp, from prepping to the doorstep, then tell us how we did."],
];

export default async function Home() {
  const [{ sizes, presets, offers }, settings] = await Promise.all([getCatalog(), getSettings()]);
  const sizeById = new Map(sizes.map((s) => [s.id, s]));
  const hampers = presets.flatMap((p) => {
    const s = sizeById.get(p.size_id);
    if (!s) return [];
    const sale = saleFor(offers as Offer[], { sizeId: s.id, presetId: p.id, price: s.price_paise });
    return [{ slug: p.slug, name: p.name, description: p.description, image_url: p.image_url, sizeCode: s.code, sizeName: s.name, price: s.price_paise, capacity: s.capacity,
      salePrice: sale?.discounted ? sale.price : null, saleLabel: sale?.label ?? null }];
  });
  const now = Date.now();
  const live = (offers as Offer[]).filter((o) => o.active && now >= Date.parse(o.starts_at) && now <= Date.parse(o.ends_at));
  const endsOn = (t: string) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero: photo first on phones */}
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-4 md:grid-cols-2 md:gap-14 md:px-6 md:py-16">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-t-[200px] rounded-b-3xl md:order-2">
            <Image src="/images/hero.jpg" alt="Wicker basket with pineapple, pear, grapes and pink carnations" fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
          </div>
          <div className="md:order-1">
            <p className="text-[13px] uppercase tracking-[.18em] text-mauve">Curated signature hampers · Chennai</p>
            <h1 className="mt-3 font-display text-[46px] font-medium leading-[1.02] text-plum md:text-[68px]">Thoughtfully curated.<br /><em>Beautifully delivered.</em></h1>
            <p className="mt-4 text-[17px] leading-relaxed text-muted md:text-[19px]">Every basket is made by hand, to order, for one person. We take only a few each week, so yours gets the time it deserves.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href="#hampers" className="btn btn-primary">Choose a hamper</Link>
              <Link href="/build" className="btn btn-ghost">Build your own</Link>
            </div>
          </div>
        </section>

        <section className="bg-plum-soft px-4 py-12 md:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-display text-[34px] leading-tight text-plum md:text-[44px]">How an order works</h2>
            <p className="mt-1 text-[16px] text-muted">You pay only once your basket is confirmed and we&apos;re ready to begin.</p>
            <ol className="mt-6 grid gap-3 md:grid-cols-4">
              {STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-4 rounded-2xl bg-white p-5 md:flex-col md:gap-2">
                  <span className="font-display text-[32px] leading-none text-[#B07A9C]">0{i + 1}</span>
                  <div><h3 className="text-[17px] font-medium">{t}</h3><p className="mt-1 text-[15px] leading-relaxed text-muted">{d}</p></div>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-[15px] text-muted">Baskets need {settings.min_lead_days} days. Need it sooner? <a href={TEL_LINK} className="text-plum underline">Call {BUSINESS_PHONE_DISPLAY}</a>.</p>
          </div>
        </section>

        <section id="hampers" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 md:px-6">
          <h2 className="font-display text-[36px] leading-tight text-plum md:text-[48px]">Signature hampers</h2>
          <p className="mb-5 mt-1 text-[16px] text-muted">Four sizes. Each one made fresh after you order.</p>
          {live.length > 0 && (
            <div className="mb-5 rounded-2xl bg-gold/10 px-4 py-3 text-[15px] text-[#6B4A12]">
              <span className="font-medium">{live.map((o) => o.name).join(" · ")}</span> is on until {endsOn(live.map((o) => o.ends_at).sort().at(-1)!)}. Prices below already include it.
            </div>
          )}
          <HamperGrid hampers={hampers} sizes={sizes.map((s) => ({ code: s.code, name: s.name }))} />
        </section>

        <section className="bg-plum px-4 py-12 text-white md:px-6">
          <div className="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[380px_1fr]">
            <div className="relative aspect-square overflow-hidden rounded-3xl"><Image src="/images/keepsake.jpg" alt="Lidded wicker basket with a gold organza bow" fill sizes="(max-width: 768px) 100vw, 380px" className="object-cover" /></div>
            <div>
              <h2 className="font-display text-[36px] leading-tight md:text-[48px]">Or build it yourself</h2>
              <p className="mt-3 text-[17px] leading-relaxed text-[#EADCEF]">Pick a size, then fill it with fruit, flowers, sweets, snacks, nuts and self-care. Watch each piece drop into your basket.</p>
              <Link href="/build" className="btn mt-6 bg-white text-plum">Start building</Link>
            </div>
          </div>
        </section>

        <section id="return-gifts" className="mx-auto grid max-w-6xl scroll-mt-20 gap-8 px-4 py-12 md:grid-cols-2 md:px-6">
          <div>
            <h2 className="font-display text-[36px] leading-tight text-plum md:text-[48px]">Return gifts and bulk orders</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-muted">Weddings, seemantham, housewarmings and pujas. Tell us about the event and we&apos;ll send a quote with colours and contents.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl"><Image src="/images/return1.jpg" alt="Rows of woven return-gift bags" fill sizes="50vw" className="object-cover" /></div>
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl"><Image src="/images/return2.jpg" alt="Woven bags with coconut, turmeric and kumkum" fill sizes="50vw" className="object-cover" /></div>
            </div>
          </div>
          <EnquiryForm />
        </section>

        <section className="bg-plum-soft px-4 py-12 md:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-display text-[30px] text-plum md:text-[36px]">Changing your mind</h2>
            <dl className="mt-4 grid gap-3 md:grid-cols-4">
              {[["Before you pay", "Cancel any time. Nothing is charged."], ["Paid, before prepping", "Full refund."],
                ["While prepping", `${settings.prepping_refund_pct}% refund, or ${settings.prepping_credit_pct}% as store credit.`],
                ["Arranging onwards", "No cancellation. Changes to items are welcome while we arrange."]].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white p-5"><dt className="text-[13px] uppercase tracking-wider text-mauve">{k}</dt><dd className="mt-1 text-[16px]">{v}</dd></div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
