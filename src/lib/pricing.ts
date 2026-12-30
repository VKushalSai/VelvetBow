// Pure functions: no database, no secrets. Unit-tested in tests/pricing.test.ts.

export type BasketLine = { itemId: number; qty: number };
export type SlotInfo = { id: number; slotWeight: number };

export function slotsUsed(lines: BasketLine[], items: Map<number, SlotInfo>): number {
  return lines.reduce((n, l) => n + (items.get(l.itemId)?.slotWeight ?? 0) * l.qty, 0);
}

export function checkBasket(lines: BasketLine[], capacity: number, items: Map<number, SlotInfo>):
  { ok: true; used: number } | { ok: false; error: string } {
  if (lines.length === 0) return { ok: false, error: "Add at least one item to your basket." };
  for (const l of lines) {
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 20) return { ok: false, error: "Please check the quantities." };
    if (!items.has(l.itemId)) return { ok: false, error: "One of the items is no longer available. Please remove it and try again." };
  }
  const used = slotsUsed(lines, items);
  if (used > capacity) return { ok: false, error: `That's ${used} spaces, but this basket holds ${capacity}.` };
  return { ok: true, used };
}

export type Offer = {
  id: number; name?: string; kind: "percent" | "flat" | "bogo" | "free_item"; value: number;
  size_ids: number[] | null; preset_id: number | null; starts_at: string; ends_at: string; active: boolean;
};

// Best automatic offer for this basket. Percent and flat offers reduce the price;
// free-item offers are honoured by the owner when packing and cost nothing here.
export function bestOffer(offers: Offer[], ctx: { sizeId: number; presetId: number | null; subtotal: number; now?: Date }):
  { offerId: number | null; discount: number } {
  const now = (ctx.now ?? new Date()).getTime();
  let best = { offerId: null as number | null, discount: 0 };
  for (const o of offers) {
    if (!o.active || now < Date.parse(o.starts_at) || now > Date.parse(o.ends_at)) continue;
    if (o.size_ids && o.size_ids.length > 0 && !o.size_ids.includes(ctx.sizeId)) continue;
    if (o.preset_id !== null && o.preset_id !== ctx.presetId) continue;
    const d = o.kind === "percent" ? Math.floor((ctx.subtotal * o.value) / 100)
            : o.kind === "flat" ? Math.min(o.value, ctx.subtotal) : 0;
    if (d > best.discount || (best.offerId === null && o.kind === "free_item")) best = { offerId: o.id, discount: d };
  }
  return best;
}

export type RefundChoice = "cash" | "store_credit";

// What a customer gets back when they cancel, by stage. Percentages come from settings.
export function cancellationTerms(
  status: string, paid: boolean, totalPaise: number,
  pct: { cash: number; credit: number },
): { allowed: boolean; options: { kind: RefundChoice; amount: number; label: string }[]; reason?: string } {
  if (status === "requested" || (status === "accepted" && !paid)) return { allowed: true, options: [] };
  if (status === "accepted" && paid) return { allowed: true, options: [{ kind: "cash", amount: totalPaise, label: "Full refund" }] };
  if (status === "prepping") {
    return { allowed: true, options: [
      { kind: "store_credit", amount: Math.round((totalPaise * pct.credit) / 100), label: `${pct.credit}% as store credit` },
      { kind: "cash", amount: Math.round((totalPaise * pct.cash) / 100), label: `${pct.cash}% refund` },
    ] };
  }
  return { allowed: false, options: [], reason: "Your basket is already being arranged, so it can no longer be cancelled." };
}
