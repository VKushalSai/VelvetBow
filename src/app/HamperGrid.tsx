"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { rupees } from "@/lib/money";

type Card = { slug: string; name: string; description: string | null; image_url: string | null; sizeCode: string; sizeName: string; price: number; capacity: number };
type SizeTab = { code: string; name: string; price: number };

export function HamperGrid({ hampers, sizes }: { hampers: Card[]; sizes: SizeTab[] }) {
  const [size, setSize] = useState("all");
  const shown = hampers.filter((h) => size === "all" || h.sizeCode === size);
  const tabs = [{ code: "all", label: "All" }, ...sizes.map((s) => ({ code: s.code, label: `${s.name} ${rupees(s.price)}` }))];
  return (
    <>
      <div role="group" aria-label="Filter by size" className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4">
        {tabs.map((t) => (
          <button key={t.code} onClick={() => setSize(t.code)} aria-pressed={size === t.code}
            className={`min-h-11 shrink-0 rounded-full border-[1.5px] px-4 text-[15px] ${size === t.code ? "border-plum bg-plum text-white" : "border-[#D9CAD6] bg-white text-plum"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((h, i) => (
          <Link key={h.slug} href={`/hampers/${h.slug}`} className="anim-in group overflow-hidden rounded-3xl border border-line bg-white" style={{ animationDelay: `${Math.min(i, 6) * 50}ms` }}>
            <div className="relative aspect-[4/3] overflow-hidden">
              {h.image_url && <Image src={h.image_url} alt={h.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />}
              <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[13px] text-plum">{h.sizeName} · {h.capacity} items</span>
            </div>
            <div className="p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-[26px] font-semibold leading-tight">{h.name}</h3>
                <span className="shrink-0 text-[18px] text-plum">{rupees(h.price)}</span>
              </div>
              <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">{h.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
