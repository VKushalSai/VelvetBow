import { bestOffer, type Offer } from "@/lib/pricing";
import { rupees } from "@/lib/money";

export type Sale = { price: number; original: number; label: string; discounted: boolean };

// What a customer sees on cards: the cut price (if the offer lowers it) and a short reason.
export function saleFor(offers: Offer[], ctx: { sizeId: number; presetId: number | null; price: number }): Sale | null {
  const best = bestOffer(offers, { sizeId: ctx.sizeId, presetId: ctx.presetId, subtotal: ctx.price });
  if (best.offerId === null) return null;
  const o = offers.find((x) => x.id === best.offerId);
  if (!o) return null;
  const name = o.name ?? "Offer";
  if (best.discount > 0) {
    const cut = o.kind === "percent" ? `${o.value}% off` : `${rupees(o.value)} off`;
    return { price: ctx.price - best.discount, original: ctx.price, label: `${name} · ${cut}`, discounted: true };
  }
  const extra = o.kind === "bogo" ? "buy one, get one" : "free gift";
  return { price: ctx.price, original: ctx.price, label: `${name} · ${extra}`, discounted: false };
}
