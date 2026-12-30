import "server-only";
import { unstable_cache } from "next/cache";
import { adminDb } from "@/lib/supabase/admin";

export type Size = { id: number; code: string; name: string; price_paise: number; capacity: number; vessel: string; sort: number };
export type Category = { id: number; name: string; sort: number };
export type Item = {
  id: number; category_id: number; name: string; slot_weight: number; figure_kind: string; figure_color: string;
  available_from_month: number | null; available_to_month: number | null;
};
export type PublicOffer = { id: number; name: string; kind: "percent" | "flat" | "bogo" | "free_item"; value: number; size_ids: number[] | null; preset_id: number | null; starts_at: string; ends_at: string; active: boolean };
export type Preset = {
  id: number; slug: string; name: string; size_id: number; description: string | null; image_url: string | null;
  vessel: string | null; sort: number; items: { item_id: number; qty: number }[];
};

function inSeason(i: Item, month: number): boolean {
  if (!i.available_from_month || !i.available_to_month) return true;
  const a = i.available_from_month, b = i.available_to_month;
  return a <= b ? month >= a && month <= b : month >= a || month <= b;
}

// Public catalogue. Read with the service key on the server but filtered to
// exactly what the public policies allow (active, not archived, in season).
async function loadCatalog() {
  const db = adminDb();
  const month = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "numeric" }).format(new Date()));
  const [sizes, categories, items, presets, presetItems, offers] = await Promise.all([
    db.from("basket_sizes").select("id, code, name, price_paise, capacity, vessel, sort").eq("active", true).order("sort"),
    db.from("categories").select("id, name, sort").eq("active", true).order("sort"),
    db.from("items").select("id, category_id, name, slot_weight, figure_kind, figure_color, available_from_month, available_to_month")
      .eq("active", true).eq("archived", false).order("name"),
    db.from("presets").select("id, slug, name, size_id, description, image_url, vessel, sort").eq("active", true).order("sort"),
    db.from("preset_items").select("preset_id, item_id, qty"),
    db.from("offers").select("id, name, kind, value, size_ids, preset_id, starts_at, ends_at, active").eq("active", true).is("code", null),
  ]);
  for (const r of [sizes, categories, items, presets, presetItems, offers]) if (r.error) throw r.error;
  const liveItems = (items.data as Item[]).filter((i) => inSeason(i, month));
  const byPreset = new Map<number, { item_id: number; qty: number }[]>();
  for (const pi of presetItems.data as { preset_id: number; item_id: number; qty: number }[]) {
    byPreset.set(pi.preset_id, [...(byPreset.get(pi.preset_id) ?? []), { item_id: pi.item_id, qty: pi.qty }]);
  }
  return {
    sizes: sizes.data as Size[],
    categories: categories.data as Category[],
    offers: (offers.data ?? []) as PublicOffer[],
    items: liveItems,
    presets: (presets.data as Omit<Preset, "items">[]).map((p) => ({ ...p, items: byPreset.get(p.id) ?? [] })),
  };
}

async function loadSettings() {
  const { data, error } = await adminDb().from("settings").select("*").single();
  if (error) throw error;
  return data as {
    min_lead_days: number; respond_within_hours: number; pay_before_prep_days: number;
    prepping_refund_pct: number; prepping_credit_pct: number; business_phone: string;
  };
}

// Cached for five minutes; owner changes call revalidateTag("catalog") to refresh at once.
export const getCatalog = unstable_cache(loadCatalog, ["catalog"], { revalidate: 300, tags: ["catalog"] });
export const getSettings = unstable_cache(loadSettings, ["settings"], { revalidate: 300, tags: ["catalog"] });
