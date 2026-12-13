import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getCatalog, getSettings } from "@/lib/catalog";
import { SiteHeader } from "@/components/SiteHeader";
import { Figure } from "@/components/Figure";
import { rupees } from "@/lib/money";
import { addDays, prettyDate, todayIST } from "@/lib/dates";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = { title: "Your details", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function RequestPage({ searchParams }: { searchParams: Promise<{ preset?: string; size?: string; items?: string }> }) {
  const sp = await searchParams;
  const [{ presets, sizes, items }, settings] = await Promise.all([getCatalog(), getSettings()]);
  const byId = new Map(items.map((i) => [i.id, i]));

  const preset = sp.preset ? presets.find((p) => p.slug === sp.preset) : undefined;
  const size = preset ? sizes.find((s) => s.id === preset.size_id) : sizes.find((s) => s.code === sp.size);
  if (!size) redirect("/");
  const lines = preset
    ? preset.items.map((x) => ({ id: x.item_id, qty: x.qty }))
    : (sp.items ?? "").split(",").map((p) => p.split(".").map(Number)).filter(([id, q]) => byId.has(id) && q > 0).map(([id, qty]) => ({ id, qty }));
  if (!preset && lines.length === 0) redirect(`/build?size=${size.code}`);

  const minDate = addDays(todayIST(), settings.min_lead_days);
  return (
    <>
      <SiteHeader back={preset ? { href: `/hampers/${preset.slug}`, label: preset.name } : { href: `/build?size=${size.code}`, label: "Your basket" }} />
      <main className="mx-auto max-w-5xl px-4 pb-4 pt-5 md:grid md:grid-cols-[1fr_340px] md:gap-8 md:px-6 md:pt-10">
        <aside className="mb-5 rounded-3xl border border-line bg-white p-4 md:order-2 md:self-start">
          <div className="flex items-center gap-4">
            {preset?.image_url && <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl"><Image src={preset.image_url} alt="" fill sizes="80px" className="object-cover" /></div>}
            <div>
              <p className="font-display text-[24px] font-semibold leading-tight">{preset?.name ?? `Your ${size.name} basket`}</p>
              <p className="text-[15px] text-muted">{size.name} · {rupees(size.price_paise)}</p>
            </div>
          </div>
          <details className="mt-3">
            <summary className="min-h-10 cursor-pointer py-2 text-[15px] text-plum">What&apos;s inside ({lines.reduce((n, l) => n + l.qty, 0)} items)</summary>
            <ul className="flex flex-col gap-1.5 pb-1">
              {lines.map((l) => { const it = byId.get(l.id); return it ? (
                <li key={l.id} className="flex items-center gap-2 text-[15px]"><Figure kind={it.figure_kind} color={it.figure_color} size={26} />{it.name}<span className="text-mauve">× {l.qty}</span></li>
              ) : null; })}
            </ul>
          </details>
          <p className="mt-2 border-t border-line pt-3 text-[14px] text-muted">Delivery in Chennai is included. You pay only after we confirm.</p>
        </aside>
        <div className="md:order-1">
          <h1 className="mb-4 font-display text-[36px] leading-tight text-plum">Almost there</h1>
          <RequestForm preset={preset?.slug} size={preset ? undefined : size.code} items={preset ? undefined : lines.map((l) => `${l.id}.${l.qty}`).join(",")}
            minDate={minDate} minDateLabel={prettyDate(minDate, { day: "numeric", month: "short" })} />
        </div>
      </main>
    </>
  );
}
