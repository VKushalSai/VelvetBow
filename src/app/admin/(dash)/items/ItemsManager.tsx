"use client";
import { useActionState, useOptimistic, useState, useTransition } from "react";
import { itemAdd, itemUpdate, type ActionResult } from "../../actions";
import { Figure, FIGURE_KINDS } from "@/components/Figure";
import { Note } from "../ui";

type Item = { id: number; category_id: number; name: string; slot_weight: number; figure_kind: string; figure_color: string; active: boolean };

export function ItemsManager({ categories, items }: { categories: { id: number; name: string }[]; items: Item[] }) {
  const [cat, setCat] = useState(categories[0]?.id ?? 0);
  const [kind, setKind] = useState("fruit");
  const [color, setColor] = useState("#B57AC9");
  const [, start] = useTransition();
  const [view, patch] = useOptimistic(items, (cur: Item[], p: { id: number; active?: boolean; gone?: boolean }) =>
    p.gone ? cur.filter((i) => i.id !== p.id) : cur.map((i) => (i.id === p.id ? { ...i, ...p } : i)));
  const [state, add, adding] = useActionState<ActionResult, FormData>(itemAdd, {});
  const [confirm, setConfirm] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <form action={add} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <p className="text-[17px] font-medium">Add an item</p>
        <label className="label">Name<input name="name" required placeholder="Rose petal jam" className="field" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">Category<select name="category_id" defaultValue={cat} className="field">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="label">Picture<select name="figure_kind" value={kind} onChange={(e) => setKind(e.target.value)} className="field">{FIGURE_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
        </div>
        <div className="flex items-center gap-4">
          <label className="label">Colour<input name="figure_color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-12 w-16 rounded-xl border border-[#D9CAD6] p-1" /></label>
          <Figure kind={kind} color={color} size={52} />
          <label className="flex min-h-11 items-center gap-2 text-[15px]"><input type="checkbox" name="big" className="size-5 accent-plum" />Takes 2 spaces</label>
        </div>
        <Note msg={state} />
        <button disabled={adding} className="btn btn-primary">Add item</button>
      </form>

      <div role="tablist" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {categories.map((c) => {
          const n = view.filter((i) => i.category_id === c.id && i.active).length;
          return <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
            className={`min-h-11 shrink-0 rounded-full border-[1.5px] px-4 text-[15px] ${cat === c.id ? "border-plum bg-plum text-white" : "border-[#D9CAD6] bg-white text-plum"}`}>{c.name} ({n})</button>;
        })}
      </div>

      <ul className="flex flex-col gap-2">
        {view.filter((i) => i.category_id === cat).map((i) => (
          <li key={i.id} className={`flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 ${i.active ? "" : "opacity-60"}`}>
            <Figure kind={i.figure_kind} color={i.figure_color} size={38} />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] leading-snug">{i.name}</p>
              <p className="text-[13px] text-mauve">{i.slot_weight > 1 ? `Takes ${i.slot_weight} spaces` : "1 space"}{!i.active && " · hidden"}</p>
            </div>
            {confirm === i.id ? (
              <>
                <button onClick={() => setConfirm(null)} className="min-h-11 px-2 text-[14px] text-muted">Keep</button>
                <button onClick={() => { setConfirm(null); start(async () => { patch({ id: i.id, gone: true }); await itemUpdate(i.id, { archived: true }); }); }} className="min-h-11 rounded-full border-[1.5px] border-alert px-3 text-[14px] text-alert">Remove</button>
              </>
            ) : (
              <>
                <button aria-pressed={i.active} onClick={() => start(async () => { patch({ id: i.id, active: !i.active }); await itemUpdate(i.id, { active: !i.active }); })}
                  className={`min-h-11 w-24 rounded-full border-[1.5px] text-[14px] ${i.active ? "border-[#BFDCC8] bg-ok-soft text-ok" : "border-line bg-[#F3EEF2] text-muted"}`}>{i.active ? "Available" : "Hidden"}</button>
                <button aria-label={`Remove ${i.name}`} onClick={() => setConfirm(i.id)} className="flex size-11 items-center justify-center rounded-full text-[20px] text-alert">×</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
