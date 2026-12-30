"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Basket, type Piece } from "@/components/Basket";
import { Figure } from "@/components/Figure";
import { rupees } from "@/lib/money";

type Size = { code: string; name: string; price_paise: number; capacity: number; salePrice: number | null; saleLabel: string | null };
type Category = { id: number; name: string };
type Item = { id: number; category_id: number; name: string; slot_weight: number; figure_kind: string; figure_color: string };
type Entry = { uid: number; itemId: number; leaving: boolean; fresh: boolean };

const STORE = "vb-basket";

export function Builder({ sizes, categories, items, initialSize }: { sizes: Size[]; categories: Category[]; items: Item[]; initialSize?: string }) {
  const router = useRouter();
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const [sizeCode, setSizeCode] = useState<string | null>(initialSize ?? null);
  const [cat, setCat] = useState(categories[0]?.id ?? 0);
  const [entries, setEntries] = useState<Entry[]>([]);
  const sheet = useRef<HTMLDialogElement>(null);
  const uid = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the basket if they step away and come back
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as { size: string; items: number[] } | null;
      if (saved && !initialSize) setSizeCode(saved.size);
      if (saved) setEntries(saved.items.filter((id) => byId.has(id)).map((itemId) => ({ uid: ++uid.current, itemId, leaving: false, fresh: false })));
    } catch { /* ignore */ }
  }, [byId, initialSize]);
  useEffect(() => {
    if (!sizeCode) return;
    try { sessionStorage.setItem(STORE, JSON.stringify({ size: sizeCode, items: entries.filter((e) => !e.leaving).map((e) => e.itemId) })); } catch { /* private mode */ }
  }, [sizeCode, entries]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const size = sizes.find((s) => s.code === sizeCode);
  const live = entries.filter((e) => !e.leaving);
  const qty = new Map<number, number>();
  live.forEach((e) => qty.set(e.itemId, (qty.get(e.itemId) ?? 0) + 1));
  const used = live.reduce((n, e) => n + (byId.get(e.itemId)?.slot_weight ?? 1), 0);
  const cap = size?.capacity ?? 0;

  const add = (id: number) => {
    const w = byId.get(id)?.slot_weight ?? 1;
    if (used + w > cap) return;
    setEntries((cur) => [...cur, { uid: ++uid.current, itemId: id, leaving: false, fresh: true }]);
    if (navigator.vibrate) navigator.vibrate(8);
  };
  const remove = (id: number) => {
    setEntries((cur) => {
      const last = [...cur].reverse().find((e) => e.itemId === id && !e.leaving);
      return last ? cur.map((e) => (e === last ? { ...e, leaving: true } : e)) : cur;
    });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setEntries((cur) => cur.filter((e) => !e.leaving).map((e) => ({ ...e, fresh: false }))), 700);
  };

  // Everything chosen so far, across all sections, in the order it was added
  const chosen = [...qty.entries()].map(([id, n]) => ({ it: byId.get(id)!, n })).filter((x) => x.it);
  const removeAll = (id: number) => { for (let i = 0; i < (qty.get(id) ?? 0); i++) remove(id); };
  const list = (
    <ul className="flex flex-col gap-2">
      {chosen.length === 0 && <li className="rounded-2xl bg-plum-soft px-4 py-5 text-center text-[15px] text-muted">Nothing yet. Pick items from the sections and they will appear here.</li>}
      {chosen.map(({ it, n }) => (
        <li key={it.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-3 py-2">
          <Figure kind={it.figure_kind} color={it.figure_color} size={34} />
          <div className="min-w-0 flex-1">
            <p className="text-[16px] leading-snug">{it.name}</p>
            {it.slot_weight > 1 && <p className="text-[12px] text-mauve">Takes {it.slot_weight} spaces each</p>}
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => remove(it.id)} aria-label={`Remove one ${it.name}`} className="flex size-10 items-center justify-center rounded-full border-[1.5px] border-[#D9CAD6] text-[20px] text-plum">−</button>
            <span className="w-5 text-center text-[16px]">{n}</span>
            <button onClick={() => add(it.id)} disabled={used + it.slot_weight > cap} aria-label={`Add one ${it.name}`} className="flex size-10 items-center justify-center rounded-full bg-plum text-[20px] text-white disabled:bg-line disabled:text-faint">+</button>
            <button onClick={() => removeAll(it.id)} aria-label={`Take out all ${it.name}`} className="flex size-10 items-center justify-center text-[20px] text-alert">×</button>
          </div>
        </li>
      ))}
    </ul>
  );

  const pieces: Piece[] = entries.map((e) => {
    const it = byId.get(e.itemId)!;
    return { uid: e.uid, kind: it.figure_kind, color: it.figure_color, big: it.slot_weight > 1, leaving: e.leaving, fresh: e.fresh };
  });

  const goOn = () => {
    if (!size || used === 0) return;
    const list = [...qty.entries()].map(([id, q]) => `${id}.${q}`).join(",");
    router.push(`/request?size=${size.code}&items=${list}`);
  };

  if (!size) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-6">
        <h1 className="font-display text-[40px] leading-tight text-plum">Start with a size</h1>
        <p className="mt-2 text-[16px] text-muted">Each size holds a set number of items. You&apos;ll fill it next.</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {sizes.map((s) => (
            <button key={s.code} onClick={() => { setSizeCode(s.code); setEntries([]); }} className="rounded-2xl border-2 border-line bg-white p-5 text-left active:border-plum">
              <span className="block font-display text-[30px] font-semibold leading-none">{s.name}</span>
              <span className="mt-2 block text-[19px] text-plum">
                {s.salePrice !== null ? (<><span className="mr-2 text-[15px] text-faint line-through">{rupees(s.price_paise)}</span>{rupees(s.salePrice)}</>) : rupees(s.price_paise)}
              </span>
              {s.saleLabel && <span className="mt-1 inline-block rounded-full bg-gold px-2.5 py-0.5 text-[12px] font-medium text-white">{s.saleLabel}</span>}
              <span className="mt-1 block text-[14px] text-muted">Holds {s.capacity} items</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const catItems = items.filter((i) => i.category_id === cat);
  const chips = (
    <div role="tablist" aria-label="Categories" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pt-2 md:mx-0 md:px-0 md:pb-3">
      {categories.map((c) => (
        <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
          className={`min-h-11 shrink-0 rounded-full border-[1.5px] px-4 text-[15px] ${cat === c.id ? "border-plum bg-plum text-white" : "border-[#D9CAD6] bg-white text-plum"}`}>
          {c.name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="mx-auto max-w-6xl md:grid md:grid-cols-[1fr_360px] md:gap-8 md:px-6 md:pt-8">
      {/* Basket: sticky on phones so every tap shows the drop */}
      <div className="sticky top-16 z-20 border-b border-line bg-cream px-4 pb-2 pt-3 md:static md:order-2 md:self-start md:rounded-3xl md:border md:bg-white md:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-display text-[22px] font-semibold leading-tight">Your {size.name} basket</p>
            <button onClick={() => setSizeCode(null)} className="min-h-9 text-[14px] text-plum underline">Change size</button>
          </div>
          <div className="flex flex-col items-end">
            <p className="text-right text-[14px] text-muted"><span className="text-[18px] text-plum">{used}</span> / {cap} spaces</p>
            <button onClick={() => sheet.current?.showModal()} className="mt-1 min-h-9 rounded-full bg-plum-soft px-3 text-[14px] text-plum md:hidden">See what I picked ({live.length})</button>
          </div>
        </div>
        <div className="md:hidden"><Basket pieces={pieces} scale={0.6} label={`Your basket with ${used} of ${cap} spaces filled`} /></div>
        <div className="hidden md:block"><Basket pieces={pieces} label={`Your basket with ${used} of ${cap} spaces filled`} /></div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-plum-soft" role="progressbar" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used}>
          <div className="h-full rounded-full bg-plum transition-[width] duration-300" style={{ width: `${Math.min(100, (used / cap) * 100)}%` }} />
        </div>
        <div className="md:hidden">{chips}</div>
        <div className="mt-4 hidden md:block">
          <p className="mb-2 text-[13px] uppercase tracking-wider text-mauve">Your picks</p>
          {list}
        </div>
      </div>

      {/* Phone: the full list in a sheet, so changes never need a trip back to each section */}
      <dialog ref={sheet} onClick={(e) => { if (e.target === sheet.current) sheet.current?.close(); }} className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-cream p-0 text-ink backdrop:bg-black/40 md:hidden">
        <div className="flex max-h-[80dvh] flex-col">
          <div className="flex items-center justify-between px-5 pb-2 pt-4">
            <div>
              <h2 className="font-display text-[26px] leading-tight text-plum">What you picked</h2>
              <p className="text-[14px] text-muted">{used} of {cap} spaces used</p>
            </div>
            <button onClick={() => sheet.current?.close()} className="btn btn-primary min-h-11">Done</button>
          </div>
          <div className="overflow-y-auto px-4 pb-6">{list}</div>
        </div>
      </dialog>

      <div className="md:order-1">
        <div className="hidden md:block">{chips}</div>
        <ul className="flex flex-col gap-2.5 px-4 pb-6 pt-3 md:grid md:grid-cols-2 md:px-0 md:pt-0">
          {catItems.map((it) => {
            const q = qty.get(it.id) ?? 0;
            const full = used + it.slot_weight > cap;
            return (
              <li key={it.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-3 py-2.5">
                <Figure kind={it.figure_kind} color={it.figure_color} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] leading-snug">{it.name}</p>
                  {it.slot_weight > 1 && <p className="text-[13px] text-mauve">Takes {it.slot_weight} spaces</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => remove(it.id)} disabled={q === 0} aria-label={`Remove one ${it.name}`}
                    className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-[#D9CAD6] text-[22px] text-plum disabled:opacity-35">−</button>
                  <span className="w-5 text-center text-[17px]" aria-live="polite">{q}</span>
                  <button onClick={() => add(it.id)} disabled={full} aria-label={`Add one ${it.name}`}
                    className="flex size-11 items-center justify-center rounded-full bg-plum text-[22px] text-white disabled:bg-line disabled:text-faint">+</button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="bottom-bar z-20 border-t border-line bg-white px-4 pt-3 md:col-span-2 md:rounded-2xl md:border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div>
            <p className="text-[18px] text-plum">{size.salePrice !== null ? (<><span className="mr-2 text-[14px] text-faint line-through">{rupees(size.price_paise)}</span>{rupees(size.salePrice)}</>) : rupees(size.price_paise)}</p>
            <p className="text-[13px] text-muted">{used === cap ? "Full and ready" : `${cap - used} spaces left`}</p>
          </div>
          <button onClick={goOn} disabled={used === 0} className="btn btn-primary flex-1 md:flex-none">Continue</button>
        </div>
      </div>
    </div>
  );
}
