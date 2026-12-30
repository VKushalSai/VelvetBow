import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";
import { SiteHeader } from "@/components/SiteHeader";
import { Figure } from "@/components/Figure";
import { rupees } from "@/lib/money";
import { saleFor } from "@/lib/sale";
import type { Offer } from "@/lib/pricing";

export const dynamic = "force-dynamic"; // data is cached in getCatalog()

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = (await getCatalog()).presets.find((x) => x.slug === slug);
  return p ? { title: p.name, description: p.description ?? undefined, openGraph: { images: p.image_url ? [p.image_url] : [] } } : {};
}

export default async function HamperPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { presets, sizes, items, offers } = await getCatalog();
  const p = presets.find((x) => x.slug === slug);
  if (!p) notFound();
  const size = sizes.find((s) => s.id === p.size_id)!;
  const sale = saleFor(offers as Offer[], { sizeId: size.id, presetId: p.id, price: size.price_paise });
  const byId = new Map(items.map((i) => [i.id, i]));
  const inside = p.items.flatMap((x) => { const it = byId.get(x.item_id); return it ? [{ ...it, qty: x.qty }] : []; });

  return (
    <>
      <SiteHeader back={{ href: "/#hampers", label: "All hampers" }} />
      <main className="mx-auto max-w-5xl md:grid md:grid-cols-2 md:gap-10 md:px-6 md:py-10">
        <div className="relative aspect-[4/5] w-full overflow-hidden md:rounded-3xl">
          {p.image_url && <Image src={p.image_url} alt={p.name} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />}
        </div>
        <div className="px-4 pt-6 md:px-0 md:pt-0">
          <p className="text-[13px] uppercase tracking-[.16em] text-mauve">{size.name} · {size.capacity} items</p>
          <h1 className="mt-2 font-display text-[42px] leading-tight text-plum">{p.name}</h1>
          <p className="mt-1 text-[22px] text-plum">
            {sale?.discounted ? (<><span className="mr-2 text-[18px] text-faint line-through">{rupees(size.price_paise)}</span>{rupees(sale.price)}</>) : rupees(size.price_paise)}
          </p>
          {sale && <p className="mt-2 inline-block rounded-full bg-gold px-3 py-1 text-[13px] font-medium text-white">{sale.label}</p>}
          <p className="mt-4 text-[17px] leading-relaxed text-muted">{p.description}</p>
          {inside.length > 0 && (
            <>
              <h2 className="mt-8 text-[17px] font-medium">What&apos;s inside</h2>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {inside.map((it) => (
                  <li key={it.id} className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2">
                    <Figure kind={it.figure_kind} color={it.figure_color} size={34} />
                    <span className="text-[15px]">{it.name}{it.qty > 1 && <span className="text-mauve"> × {it.qty}</span>}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[14px] text-faint">Fruit and flowers follow the season, so we may swap like for like. Arranged in a {p.vessel?.toLowerCase() ?? size.vessel.toLowerCase()}.</p>
            </>
          )}
          <div className="h-28 md:hidden" />
        </div>
      </main>
      <div className="bottom-bar fixed inset-x-0 z-20 border-t border-line bg-white px-4 pt-3 md:static md:mx-auto md:max-w-5xl md:border-0 md:bg-transparent md:px-6">
        <div className="flex gap-3">
          <Link href={`/build?size=${size.code}`} className="btn btn-ghost hidden sm:inline-flex">Build my own instead</Link>
          <Link href={`/request?preset=${p.slug}`} className="btn btn-primary flex-1 sm:flex-none">Request this basket</Link>
        </div>
      </div>
    </>
  );
}
