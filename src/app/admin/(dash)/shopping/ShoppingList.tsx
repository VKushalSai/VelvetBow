"use client";
import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { shoppingAdd, shoppingBuy, shoppingUnbuy, shoppingUpdate, type ActionResult } from "../../actions";
import { Note } from "../ui";

export type Line = { id: number; label: string; qty: number; bought: boolean; spent: number };
export type OrderGroup = { key: string; orderId: number | null; live: boolean; status: string; title: string; sub: string; due: string; daysAway: number; dueIso: string; lines: Line[] };

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
type Dialog = { mode: "buy" | "edit"; line: Line } | null;

export function ShoppingList({ live, past, extra }: { live: OrderGroup[]; past: OrderGroup[]; extra: OrderGroup }) {
  const [, start] = useTransition();
  const [dlg, setDlg] = useState<Dialog>(null);
  const flat = [...live, extra, ...past].flatMap((g) => g.lines);
  const [view, patch] = useOptimistic(flat, (cur: Line[], p: { id: number } & Partial<Line> & { gone?: boolean }) =>
    p.gone ? cur.filter((l) => l.id !== p.id) : cur.map((l) => (l.id === p.id ? { ...l, ...p } : l)));
  const byId = new Map(view.map((l) => [l.id, l]));
  const linesOf = (g: OrderGroup) => g.lines.flatMap((l) => (byId.has(l.id) ? [byId.get(l.id)!] : []));

  const liveLines = [...live, extra].flatMap(linesOf);
  const left = liveLines.filter((l) => !l.bought).length;
  const spent = liveLines.reduce((n, l) => n + l.spent, 0);

  const untick = (l: Line) => start(async () => { patch({ id: l.id, bought: false, spent: 0 }); await shoppingUnbuy(l.id); });

  return (
    <div className="flex flex-col gap-4">
      <div className={`flex gap-3 ${live.length === 0 && extra.lines.length === 0 ? "opacity-60" : ""}`}>
        <div className="flex-1 rounded-2xl bg-white p-4"><p className="text-[13px] text-muted">Still to buy</p><p className="font-display text-[28px]">{left}</p></div>
        <div className="flex-1 rounded-2xl bg-white p-4"><p className="text-[13px] text-muted">Spent on these orders</p><p className="font-display text-[28px]">{inr(spent)}</p></div>
      </div>

      {live.length === 0 && (
        <p className="rounded-2xl bg-[#ECE8EC] p-6 text-muted">Nothing to buy for any order right now. When a customer pays and you move their order to Prepping, its shopping list appears here.</p>
      )}
      {live.map((g, i) => <OrderCard key={g.key} g={g} lines={linesOf(g)} open={i === 0} onTick={(l) => setDlg({ mode: "buy", line: l })} onUntick={untick} onEdit={(l) => setDlg({ mode: "edit", line: l })} />)}

      <ExtraAdd live={live} />
      {extra.lines.length > 0 && <OrderCard g={extra} lines={linesOf(extra)} open={false} onTick={(l) => setDlg({ mode: "buy", line: l })} onUntick={untick} onEdit={(l) => setDlg({ mode: "edit", line: l })} />}

      {past.length > 0 && (
        <details className="rounded-3xl bg-[#ECE8EC] p-4">
          <summary className="min-h-11 cursor-pointer py-2 text-[15px] text-[#6F6A70]">Earlier orders ({past.length})</summary>
          <div className="mt-2 flex flex-col gap-2">{past.map((g) => <OrderCard key={g.key} g={g} lines={linesOf(g)} open={false} muted onTick={() => {}} onUntick={() => {}} onEdit={() => {}} />)}</div>
        </details>
      )}

      <LineDialog dlg={dlg} close={() => setDlg(null)}
        onBuy={(l, qty, rupees) => start(async () => { patch({ id: l.id, bought: true, qty, spent: Number(rupees) || 0 }); await shoppingBuy(l.id, qty, rupees); })}
        onSave={(l, label, qty) => start(async () => { patch({ id: l.id, label, qty }); await shoppingUpdate(l.id, { label, qty }); })}
        onRemove={(l) => start(async () => { patch({ id: l.id, gone: true }); await shoppingUpdate(l.id, { removed: true }); })} />
    </div>
  );
}

function OrderCard({ g, lines, open, muted, onTick, onUntick, onEdit }: { g: OrderGroup; lines: Line[]; open: boolean; muted?: boolean;
  onTick: (l: Line) => void; onUntick: (l: Line) => void; onEdit: (l: Line) => void }) {
  const got = lines.filter((l) => l.bought).length;
  const all = lines.length > 0 && got === lines.length;
  const cost = lines.reduce((n, l) => n + l.spent, 0);
  const soon = !muted && g.orderId !== null && g.daysAway <= 2;
  return (
    <details open={open} className={`rounded-3xl p-1 ${muted ? "bg-white/60 text-[#6F6A70]" : "bg-white"} ${!muted && g.orderId !== null ? "border-l-4 border-plum" : ""}`}>
      <summary className="flex min-h-14 cursor-pointer flex-col justify-center gap-0.5 px-4 py-3">
        <span className="flex items-start justify-between gap-3">
          <span className={`text-[17px] font-medium ${muted ? "" : "text-plum"}`}>{g.title}</span>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] ${all ? "bg-ok-soft text-ok" : muted ? "bg-[#ECE8EC]" : "bg-plum-soft text-plum"}`}>{all ? "All bought" : `${got} of ${lines.length} bought`}</span>
        </span>
        <span className="text-[14px] text-muted">{g.sub}</span>
        {g.due && <span className={`text-[14px] ${soon ? "font-medium text-warn" : "text-muted"}`}>Delivery {g.due}{!muted && (g.daysAway <= 0 ? " · today" : ` · in ${g.daysAway} day${g.daysAway === 1 ? "" : "s"}`)}</span>}
        {cost > 0 && <span className="text-[13px] text-muted">Spent so far {inr(cost)}</span>}
      </summary>
      <ul className="px-2 pb-2">
        {lines.map((l) => (
          <li key={l.id} className="flex items-center gap-1 border-t border-line">
            <button role="checkbox" aria-checked={l.bought} aria-label={l.bought ? `Undo bought ${l.label}` : `Mark ${l.label} as bought`} disabled={muted}
              onClick={() => (l.bought ? onUntick(l) : onTick(l))} className="flex size-12 shrink-0 items-center justify-center">
              <span className={`flex size-7 items-center justify-center rounded-full border-2 text-[15px] ${l.bought ? "border-plum bg-plum text-white" : "border-[#BFAFBE]"}`}>{l.bought ? "✓" : ""}</span>
            </button>
            <button onClick={() => onEdit(l)} disabled={muted} className="min-h-12 min-w-0 flex-1 py-2 text-left">
              <span className={`block text-[16px] leading-snug ${l.bought ? "text-faint line-through" : ""}`}>{l.label}</span>
              <span className="block text-[13px] text-muted">{l.bought ? `Bought ${l.qty}${l.spent ? ` · ${inr(l.spent)}` : ""}` : `Need ${l.qty}`}</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ExtraAdd({ live }: { live: OrderGroup[] }) {
  const [state, add, adding] = useActionState<ActionResult, FormData>(shoppingAdd, {});
  return (
    <details className="rounded-3xl bg-white p-1">
      <summary className="min-h-12 cursor-pointer px-4 py-3 text-[15px] text-plum">+ Add something to buy</summary>
      <form action={add} className="flex flex-col gap-3 px-4 pb-4">
        <label className="label">What do you need?<input name="label" placeholder="Gold organza ribbon" className="field" /></label>
        <label className="label">How many?<input name="qty" inputMode="decimal" defaultValue="1" className="field" /></label>
        <label className="label">Which order is it for?
          <select name="order_id" className="field" defaultValue="">
            <option value="">No particular order</option>
            {live.filter((g) => g.orderId !== null).map((g) => <option key={g.key} value={g.orderId!}>{g.title}</option>)}
          </select>
        </label>
        <button disabled={adding} className="btn btn-primary">Add to list</button>
        <Note msg={state} />
      </form>
    </details>
  );
}

// One pop-up for both jobs: "I bought it" (how many, what it cost) and "change this line".
function LineDialog({ dlg, close, onBuy, onSave, onRemove }: { dlg: Dialog; close: () => void;
  onBuy: (l: Line, qty: number, rupees: string) => void; onSave: (l: Line, label: string, qty: number) => void; onRemove: (l: Line) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [err, setErr] = useState("");
  useEffect(() => { const d = ref.current; if (!d) return; setErr(""); if (dlg && !d.open) d.showModal(); if (!dlg && d.open) d.close(); }, [dlg]);
  const l = dlg?.line;
  return (
    <dialog ref={ref} onClose={close} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-ink backdrop:bg-black/40">
      {dlg && l && (
        <form key={`${dlg.mode}-${l.id}`} className="flex flex-col gap-4 p-5" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const qty = Number(f.get("qty"));
          if (!(qty > 0)) { setErr("Enter a number above zero."); return; }
          if (dlg.mode === "buy") onBuy(l, qty, String(f.get("price") ?? "").replace(/[^\d.]/g, ""));
          else { const label = String(f.get("label") ?? "").trim(); if (!label) { setErr("Give it a name."); return; } onSave(l, label, qty); }
          close();
        }}>
          {dlg.mode === "buy" ? (
            <>
              <h2 className="font-display text-[28px] leading-tight text-plum">{l.label}</h2>
              <label className="label">How many did you buy?<input name="qty" inputMode="decimal" defaultValue={l.qty} autoFocus className="field" /></label>
              <label className="label">What did you pay in total? (₹)<input name="price" inputMode="decimal" placeholder="e.g. 450" className="field" /></label>
              <p className="text-[13px] text-muted">The amount goes into this month&apos;s costs. You can leave it empty and add it later.</p>
            </>
          ) : (
            <>
              <h2 className="font-display text-[28px] leading-tight text-plum">Change this item</h2>
              <label className="label">Name<input name="label" defaultValue={l.label} className="field" /></label>
              <label className="label">How many do you need?<input name="qty" inputMode="decimal" defaultValue={l.qty} className="field" /></label>
            </>
          )}
          {err && <p role="alert" className="rounded-xl bg-alert-soft px-3 py-2 text-[14px] text-alert">{err}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={close} className="btn btn-soft flex-1">Cancel</button>
            <button className="btn btn-primary flex-1">{dlg.mode === "buy" ? "Save as bought" : "Save"}</button>
          </div>
          {dlg.mode === "edit" && <button type="button" onClick={() => { onRemove(l); close(); }} className="self-start text-[14px] text-alert underline">Remove from the list</button>}
        </form>
      )}
    </dialog>
  );
}
