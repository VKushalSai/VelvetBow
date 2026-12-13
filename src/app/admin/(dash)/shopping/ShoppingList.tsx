"use client";
import { useActionState, useOptimistic, useTransition } from "react";
import { shoppingAdd, shoppingSpend, shoppingUpdate, type ActionResult } from "../../actions";
import { Note } from "../ui";

type Line = { id: number; label: string; category: string; qty: number; unit: string; bought: boolean; ref: string | null; spent: number };

export function ShoppingList({ lines }: { lines: Line[] }) {
  const [, start] = useTransition();
  const [view, patch] = useOptimistic(lines, (cur: Line[], p: { id: number } & Partial<Line> & { gone?: boolean }) =>
    p.gone ? cur.filter((l) => l.id !== p.id) : cur.map((l) => (l.id === p.id ? { ...l, ...p } : l)));
  const [addState, add, adding] = useActionState<ActionResult, FormData>(shoppingAdd, {});
  const left = view.filter((l) => !l.bought).length;
  const total = view.reduce((n, l) => n + l.spent, 0);

  // Group by category, keeping baskets first
  const groups = new Map<string, Line[]>();
  view.forEach((l) => groups.set(l.category, [...(groups.get(l.category) ?? []), l]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3">
        <div className="flex-1 rounded-2xl bg-white p-4"><p className="text-[13px] text-muted">Still to buy</p><p className="font-display text-[28px]">{left} <span className="text-[16px] text-muted">of {view.length}</span></p></div>
        <div className="flex-1 rounded-2xl bg-white p-4"><p className="text-[13px] text-muted">Spent</p><p className="font-display text-[28px]">₹{total.toLocaleString("en-IN")}</p></div>
      </div>

      {[...groups.entries()].map(([cat, ls]) => (
        <section key={cat} className="rounded-3xl bg-white p-2">
          <h2 className="px-3 pb-1 pt-2 text-[13px] uppercase tracking-wider text-mauve">{cat}</h2>
          <ul>
            {ls.map((l) => (
              <li key={l.id} className={`flex flex-wrap items-center gap-2 border-t border-line px-2 py-2 first:border-0 ${l.bought ? "opacity-55" : ""}`}>
                <input type="checkbox" checked={l.bought} aria-label={`Bought ${l.label}`} className="size-6 accent-plum"
                  onChange={(e) => { const b = e.target.checked; start(async () => { patch({ id: l.id, bought: b }); await shoppingUpdate(l.id, { bought: b }); }); }} />
                <input defaultValue={l.label} aria-label="Item" className={`min-w-0 flex-1 rounded-lg px-2 py-2 text-[16px] ${l.bought ? "line-through" : ""}`}
                  onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== l.label) start(() => shoppingUpdate(l.id, { label: v }).then(() => {})); }} />
                <input defaultValue={l.qty} inputMode="decimal" aria-label={`Quantity of ${l.label}`} className="w-14 rounded-lg border border-line px-2 py-2 text-center text-[16px]"
                  onBlur={(e) => { const v = Number(e.target.value); if (v > 0 && v !== l.qty) start(() => shoppingUpdate(l.id, { qty: v }).then(() => {})); }} />
                <input defaultValue={l.unit} placeholder="unit" aria-label={`Unit for ${l.label}`} className="w-16 rounded-lg border border-line px-2 py-2 text-[16px]"
                  onBlur={(e) => { const v = e.target.value.trim(); if (v !== l.unit) start(() => shoppingUpdate(l.id, { unit: v }).then(() => {})); }} />
                <label className="flex items-center gap-1 text-[14px] text-muted">₹<input defaultValue={l.spent || ""} inputMode="decimal" placeholder="spent" aria-label={`Spent on ${l.label}`} className="w-20 rounded-lg border border-line px-2 py-2 text-[16px]"
                  onBlur={(e) => { if (Number(e.target.value || 0) !== l.spent) start(() => shoppingSpend(l.id, e.target.value || "0").then(() => {})); }} /></label>
                <button aria-label={`Remove ${l.label}`} className="flex size-11 items-center justify-center rounded-full text-[20px] text-alert"
                  onClick={() => start(async () => { patch({ id: l.id, gone: true }); await shoppingUpdate(l.id, { removed: true }); })}>×</button>
                {l.ref && <span className="basis-full pl-9 text-[12px] text-faint">For {l.ref}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <form action={add} className="flex flex-wrap items-end gap-2 rounded-3xl bg-white p-4">
        <label className="label min-w-0 flex-[3_1_200px]">Add a line<input name="label" placeholder="Gold organza ribbon" className="field" /></label>
        <label className="label w-20">Qty<input name="qty" inputMode="decimal" defaultValue="1" className="field" /></label>
        <label className="label w-20">Unit<input name="unit" placeholder="m" className="field" /></label>
        <button disabled={adding} className="btn btn-primary">Add</button>
        <div className="basis-full"><Note msg={addState} /></div>
      </form>
    </div>
  );
}
