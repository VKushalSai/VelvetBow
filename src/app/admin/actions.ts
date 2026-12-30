"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/admin";
import { sessionDb } from "@/lib/supabase/server";
import { testPaymentsAllowed } from "@/lib/razorpay";
import { recordPayment, acceptOrder, createPhoneOrder, declineOrder, moveToStage, ownerCancel, resolveChange, type Stage } from "@/lib/orders";
import { toPaise } from "@/lib/money";

// Every action re-checks the owner. Never trust that the page was reached legitimately.
export type ActionResult = { ok?: boolean; error?: string; message?: string };
const done = (paths: string[], message?: string): ActionResult => { paths.forEach((p) => revalidatePath(p)); return { ok: true, message }; };
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const id = (v: unknown) => z.coerce.number().int().positive().parse(v);

// ── Requests and orders ───────────────────────────────────────────────
export async function acceptAction(orderId: number, useCredit: boolean): Promise<ActionResult> {
  await requireOwner();
  const r = await acceptOrder(id(orderId), { useCredit });
  return r.ok ? done(["/admin", "/admin/orders"], "Accepted. Payment link sent.") : { error: r.error };
}
export async function declineAction(orderId: number): Promise<ActionResult> {
  await requireOwner();
  const r = await declineOrder(id(orderId));
  return r.ok ? done(["/admin"], "Declined. They've been told and nothing was charged.") : { error: r.error };
}
export async function stageAction(orderId: number, to: Stage): Promise<ActionResult> {
  await requireOwner();
  if (!["prepping", "arranging", "shipping", "delivered"].includes(to)) return { error: "Unknown stage." };
  const r = await moveToStage(id(orderId), to);
  return r.ok ? done(["/admin/orders", "/admin/shopping"]) : { error: r.error };
}
export async function ownerCancelAction(orderId: number, reason: string): Promise<ActionResult> {
  await requireOwner();
  const r = await ownerCancel(id(orderId), reason.slice(0, 200));
  return r.ok ? done(["/admin", "/admin/orders", "/admin/shopping"], "Cancelled and refunded in full.") : { error: r.error };
}
export async function changeAction(changeId: number, action: "approve" | "reject" | "charge", rupees: string): Promise<ActionResult> {
  await requireOwner();
  const r = await resolveChange(id(changeId), action, toPaise(rupees));
  return r.ok ? done(["/admin/orders"]) : { error: r.error };
}
export async function ownerNoteAction(orderId: number, note: string): Promise<ActionResult> {
  await requireOwner();
  await adminDb().from("orders").update({ owner_note: note.slice(0, 2000) }).eq("id", id(orderId));
  return done(["/admin/orders"]);
}
export async function phoneOrderAction(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireOwner();
  const r = await createPhoneOrder({
    customerName: s(f, "customerName"), customerPhone: s(f, "customerPhone"), customerEmail: s(f, "customerEmail"),
    recipientName: s(f, "recipientName"), address: s(f, "address"), pincode: s(f, "pincode"), deliveryDate: s(f, "deliveryDate"),
    basket: s(f, "basket"), rushFeePaise: toPaise(s(f, "rushFee") || 0), notes: s(f, "notes"), cardMessage: s(f, "cardMessage"),
    alreadyPaid: s(f, "pay") === "paid",
  });
  return r.ok ? done(["/admin/orders", "/admin/shopping"], `${r.ref} created.`) : { error: r.error };
}

// Test mode only: pretend the customer paid, exactly as the payment provider would report it.
export async function testPayAction(orderId: number): Promise<ActionResult> {
  await requireOwner();
  if (!testPaymentsAllowed()) return { error: "Test payments are switched off." };
  const { data: pay } = await adminDb().from("payments").select("provider_link_id, amount_paise, status").eq("order_id", id(orderId)).eq("status", "created").order("id", { ascending: false }).limit(1).maybeSingle();
  if (!pay?.provider_link_id || !String(pay.provider_link_id).startsWith("plink_dev_")) return { error: "No test payment link on this order." };
  await recordPayment(pay.provider_link_id, "pay_dev_" + Math.random().toString(36).slice(2, 10), pay.amount_paise);
  return done(["/admin/orders", "/admin/shopping"], "Test payment recorded. The order is now Prepping.");
}

// ── Shopping list ─────────────────────────────────────────────────────
export async function shoppingUpdate(lineId: number, patch: { label?: string; qty?: number; unit?: string; bought?: boolean; removed?: boolean }): Promise<ActionResult> {
  await requireOwner();
  const clean = z.object({
    label: z.string().trim().min(1).max(120).optional(), qty: z.number().positive().max(9999).optional(),
    unit: z.string().trim().max(20).optional(), bought: z.boolean().optional(), removed: z.boolean().optional(),
  }).parse(patch);
  await adminDb().from("shopping_lines").update(clean).eq("id", id(lineId));
  return done(["/admin/shopping"]);
}
export async function shoppingAdd(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireOwner();
  const label = s(f, "label");
  if (!label) return { error: "What do you need to buy?" };
  const qty = Number(s(f, "qty") || 1);
  const orderId = Number(s(f, "order_id"));
  await adminDb().from("shopping_lines").insert({
    label: label.slice(0, 120), qty: qty > 0 ? qty : 1, category: "Added by you", sort: 1,
    order_id: Number.isInteger(orderId) && orderId > 0 ? orderId : null,
  });
  return done(["/admin/shopping"], "Added.");
}
// Ticking an item: how many she bought and what it cost. Logged as spending for the month.
export async function shoppingBuy(lineId: number, qty: number, rupees: string): Promise<ActionResult> {
  await requireOwner();
  const q = z.number().positive().max(9999).safeParse(qty);
  if (!q.success) return { error: "Enter how many you bought." };
  await adminDb().from("shopping_lines").update({ bought: true, qty: q.data }).eq("id", id(lineId));
  const r = await shoppingSpend(lineId, rupees || "0");
  return r.error ? r : done(["/admin/shopping", "/admin/month"]);
}
// Un-ticking: back on the list, and the cost is taken out of the month.
export async function shoppingUnbuy(lineId: number): Promise<ActionResult> {
  await requireOwner();
  await adminDb().from("shopping_lines").update({ bought: false }).eq("id", id(lineId));
  await adminDb().from("expenses").delete().eq("shopping_line_id", id(lineId));
  return done(["/admin/shopping", "/admin/month"]);
}
// Spending on a line is stored as an expense, so it flows into the monthly summary.
export async function shoppingSpend(lineId: number, rupees: string): Promise<ActionResult> {
  await requireOwner();
  const db = adminDb();
  const amount = toPaise(rupees);
  const { data: line } = await db.from("shopping_lines").select("id, label, order_id").eq("id", id(lineId)).single();
  if (!line) return { error: "Line not found." };
  if (amount === 0) {
    await db.from("expenses").delete().eq("shopping_line_id", line.id);
  } else {
    await db.from("expenses").upsert({ shopping_line_id: line.id, kind: "cogs", description: line.label, amount_paise: amount, order_id: line.order_id }, { onConflict: "shopping_line_id" });
  }
  return done(["/admin/shopping", "/admin/month"]);
}

// ── Items customers can choose ─────────────────────────────────────────
const itemSchema = z.object({
  name: z.string().trim().min(2).max(80), category_id: z.coerce.number().int().positive(),
  slot_weight: z.coerce.number().int().min(1).max(5), figure_kind: z.string().max(20), figure_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export async function itemAdd(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = itemSchema.safeParse({ name: s(f, "name"), category_id: s(f, "category_id"), slot_weight: f.get("big") === "on" ? 2 : 1, figure_kind: s(f, "figure_kind"), figure_color: s(f, "figure_color") });
  if (!parsed.success) return { error: "Give the item a name and category." };
  const { error } = await adminDb().from("items").insert(parsed.data);
  if (error) return { error: error.code === "23505" ? "There's already an item with that name." : error.message };
  revalidateTag("catalog");
  return done(["/admin/items", "/build", "/"], `${parsed.data.name} added.`);
}
export async function itemUpdate(itemId: number, patch: { active?: boolean; archived?: boolean; slot_weight?: number; name?: string }): Promise<ActionResult> {
  await requireOwner();
  const clean = z.object({ active: z.boolean().optional(), archived: z.boolean().optional(), slot_weight: z.number().int().min(1).max(5).optional(), name: z.string().trim().min(2).max(80).optional() }).parse(patch);
  if (clean.archived) clean.active = false;
  await adminDb().from("items").update(clean).eq("id", id(itemId));
  revalidateTag("catalog");
  return done(["/admin/items", "/build", "/"]);
}

// ── Offers ────────────────────────────────────────────────────────────
export async function offerAdd(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireOwner();
  const kind = s(f, "kind") as "percent" | "flat";
  const raw = Number(s(f, "value"));
  const value = kind === "percent" ? Math.round(raw) : toPaise(raw);
  if (!s(f, "name") || !(value > 0) || (kind === "percent" && value > 90)) return { error: "Name the offer and give it a sensible value." };
  const starts = s(f, "starts"), ends = s(f, "ends");
  if (!starts || !ends || ends < starts) return { error: "Choose start and end dates." };
  const sizeIds = f.getAll("size_ids").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
  const { error } = await adminDb().from("offers").insert({
    name: s(f, "name").slice(0, 80), kind, value,
    size_ids: sizeIds.length > 0 ? sizeIds : null,
    starts_at: `${starts}T00:00:00+05:30`, ends_at: `${ends}T23:59:59+05:30`,
  });
  if (!error) revalidateTag("catalog");
  return error ? { error: error.message } : done(["/admin/offers", "/", "/build"], "Offer saved. It shows on the website and applies automatically to new requests.");
}
export async function offerToggle(offerId: number, active: boolean): Promise<ActionResult> {
  await requireOwner();
  await adminDb().from("offers").update({ active }).eq("id", id(offerId));
  revalidateTag("catalog");
  return done(["/admin/offers", "/", "/build"]);
}

// ── Money and feedback ─────────────────────────────────────────────────
export async function expenseAdd(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireOwner();
  const kind = s(f, "kind");
  if (!["cogs", "capex", "fees", "other"].includes(kind)) return { error: "Choose a type." };
  const amount = toPaise(s(f, "amount"));
  if (!amount || !s(f, "description")) return { error: "Add what it was and how much." };
  await adminDb().from("expenses").insert({ kind, description: s(f, "description").slice(0, 200), amount_paise: amount, spent_on: s(f, "spent_on") || undefined });
  return done(["/admin/month"], "Saved.");
}
export async function feedbackReplied(orderId: number): Promise<ActionResult> {
  await requireOwner();
  await adminDb().from("feedback").update({ replied_at: new Date().toISOString() }).eq("order_id", id(orderId));
  return done(["/admin/feedback"]);
}
export async function blockDate(_: ActionResult, f: FormData): Promise<ActionResult> {
  await requireOwner();
  const day = s(f, "day");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Pick a date." };
  await adminDb().from("blocked_dates").upsert({ day, reason: s(f, "reason").slice(0, 120) || null });
  return done(["/admin/settings"], "Date blocked.");
}
export async function unblockDate(day: string): Promise<ActionResult> {
  await requireOwner();
  await adminDb().from("blocked_dates").delete().eq("day", day);
  return done(["/admin/settings"]);
}
export async function signOut() {
  const db = await sessionDb();
  await db.auth.signOut();
  redirect("/admin/login");
}
