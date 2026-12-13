import "server-only";
import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { getCatalog, getSettings } from "@/lib/catalog";
import { bestOffer, cancellationTerms, checkBasket, type Offer, type RefundChoice } from "@/lib/pricing";
import { createPaymentLink, refundPayment } from "@/lib/razorpay";
import { sendWhatsApp } from "@/lib/whatsapp";
import { billHtml, sendEmail } from "@/lib/email";
import { addDays, prettyDate, prettyDateTime, todayIST } from "@/lib/dates";
import { rupees } from "@/lib/money";
import { normalisePhone } from "@/lib/phone";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

// ─────────────────────────────────────────────────────────────────────────
// Loading
// ─────────────────────────────────────────────────────────────────────────

const ORDER_SELECT =
  "*, customers(id, name, phone, email), basket_sizes(code, name, capacity), presets(name, slug, image_url)";

export type OrderRow = {
  id: number; ref: string; tracking_token: string; status: string; source: string; is_rush: boolean;
  delivery_date: string; delivery_slot: string | null; recipient_name: string; recipient_phone: string | null;
  address_line: string; pincode: string; card_message: string | null; customer_note: string | null;
  call_requested: boolean; owner_note: string | null; vessel: string;
  size_price_paise: number; delivery_fee_paise: number; discount_paise: number; credit_used_paise: number; total_paise: number;
  respond_by: string; pay_by: string | null; paid_at: string | null; accepted_at: string | null; delivered_at: string | null;
  closed_at: string | null; close_reason: string | null; payment_link_url: string | null; created_at: string;
  customers: { id: string; name: string; phone: string; email: string | null };
  basket_sizes: { code: string; name: string; capacity: number };
  presets: { name: string; slug: string; image_url: string | null } | null;
};

export async function loadOrder(id: number): Promise<OrderRow | null> {
  const { data } = await adminDb().from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle();
  return data as OrderRow | null;
}

const uuid = z.string().uuid();
export async function loadOrderByToken(token: string): Promise<OrderRow | null> {
  if (!uuid.safeParse(token).success) return null;
  const { data } = await adminDb().from("orders").select(ORDER_SELECT).eq("tracking_token", token).maybeSingle();
  return data as OrderRow | null;
}

export const basketName = (o: Pick<OrderRow, "presets" | "basket_sizes">) =>
  o.presets?.name ?? `Build your own · ${o.basket_sizes.name}`;
export const trackUrl = (o: Pick<OrderRow, "tracking_token">) => `${env().NEXT_PUBLIC_SITE_URL}/track/${o.tracking_token}`;
const firstName = (n: string) => n.trim().split(/\s+/)[0];

async function transition(id: number, to: string | null, actor: "customer" | "owner" | "system", note: string | null, patch: Record<string, unknown> = {}) {
  const { data, error } = await adminDb().rpc("transition_order", { p_id: id, p_to: to, p_actor: actor, p_note: note, p_patch: patch });
  if (error) throw new Error(error.message);
  return data;
}

// ─────────────────────────────────────────────────────────────────────────
// Customer: send a request
// ─────────────────────────────────────────────────────────────────────────

export const requestSchema = z.object({
  presetSlug: z.string().max(80).optional(),
  sizeCode: z.string().max(20).optional(),
  lines: z.array(z.object({ itemId: z.number().int().positive(), qty: z.number().int().min(1).max(20) })).max(40).default([]),
  customerName: z.string().trim().min(2, "Please enter your name.").max(80),
  customerPhone: z.string().trim().min(8, "Please enter your WhatsApp number.").max(20),
  customerEmail: z.string().trim().email("Please check your email address.").max(120).optional().or(z.literal("")),
  recipientName: z.string().trim().min(1, "Who is the basket for?").max(80),
  recipientPhone: z.string().trim().max(20).optional().or(z.literal("")),
  address: z.string().trim().min(8, "Please enter the full delivery address.").max(400),
  pincode: z.string().trim().regex(/^\d{6}$/, "Please enter a 6-digit pincode."),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a delivery date."),
  deliverySlot: z.enum(["morning", "afternoon", "evening"]).default("morning"),
  cardMessage: z.string().trim().max(500).optional().or(z.literal("")),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
  callRequested: z.boolean().default(false),
  agreed: z.literal(true, { errorMap: () => ({ message: "Please accept the cancellation policy." }) }),
});
export type RequestInput = z.infer<typeof requestSchema>;

export async function createRequest(raw: unknown): Promise<Result<{ token: string; ref: string }>> {
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const input = parsed.data;
  const db = adminDb();

  const phone = normalisePhone(input.customerPhone);
  if (!phone) return { ok: false, error: "Please enter a valid WhatsApp number, with the country code if outside India." };
  const recipientPhone = input.recipientPhone ? normalisePhone(input.recipientPhone) : null;
  if (input.recipientPhone && !recipientPhone) return { ok: false, error: "Please check the recipient's phone number." };

  const [settings, catalog] = await Promise.all([getSettings(), getCatalog()]);

  // Date rules: at least the lead time away, not a blocked day, within a year.
  const earliest = addDays(todayIST(), settings.min_lead_days);
  if (input.deliveryDate < earliest) {
    return { ok: false, error: `The earliest date we can take online is ${prettyDate(earliest)}. For sooner, please call us.` };
  }
  if (input.deliveryDate > addDays(todayIST(), 365)) return { ok: false, error: "Please choose a date within the next year." };
  const { data: blocked } = await db.from("blocked_dates").select("day").eq("day", input.deliveryDate).maybeSingle();
  if (blocked) return { ok: false, error: `We're fully booked on ${prettyDate(input.deliveryDate)}. Please choose another day.` };

  const { data: area } = await db.from("delivery_areas").select("pincode, fee_paise").eq("pincode", input.pincode).eq("active", true).maybeSingle();
  if (!area) return { ok: false, error: "Sorry, we don't deliver to that pincode yet. Message us and we'll see what we can do." };

  // What's going in the basket
  let size = catalog.sizes.find((s) => s.code === input.sizeCode);
  let lines = input.lines;
  let presetId: number | null = null;
  let vessel: string | undefined;
  if (input.presetSlug) {
    const preset = catalog.presets.find((p) => p.slug === input.presetSlug);
    if (!preset) return { ok: false, error: "That hamper isn't available right now." };
    size = catalog.sizes.find((s) => s.id === preset.size_id);
    presetId = preset.id;
    vessel = preset.vessel ?? undefined;
    lines = preset.items.map((i) => ({ itemId: i.item_id, qty: i.qty }));
  }
  if (!size) return { ok: false, error: "Please choose a basket size." };
  vessel ??= size.vessel;

  // Preset contents include items she may have switched off; only check custom baskets strictly.
  const itemMap = new Map(catalog.items.map((i) => [i.id, { id: i.id, slotWeight: i.slot_weight }]));
  if (!presetId) {
    const check = checkBasket(lines, size.capacity, itemMap);
    if (!check.ok) return check;
  } else {
    lines = lines.filter((l) => itemMap.has(l.itemId));
  }

  // Gentle flood protection: a few requests per number per hour.
  const { data: existing } = await db.from("customers").select("id").eq("phone", phone).maybeSingle();
  if (existing) {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("orders").select("id", { count: "exact", head: true }).eq("customer_id", existing.id).gte("created_at", since);
    if ((count ?? 0) >= 3) return { ok: false, error: "We've received a few requests from this number already. Please message us on WhatsApp." };
  }

  const { data: offers } = await db.from("offers").select("*").eq("active", true).is("code", null);
  const offer = bestOffer((offers ?? []) as Offer[], { sizeId: size.id, presetId, subtotal: size.price_paise });

  const respondBy = new Date(Date.now() + settings.respond_within_hours * 3600_000).toISOString();
  const { data, error } = await db.rpc("create_order", {
    p: {
      actor: "customer", source: "web", status: "requested",
      customer_name: input.customerName, customer_phone: phone, customer_email: input.customerEmail || "",
      size_id: size.id, preset_id: presetId ?? "",
      delivery_date: input.deliveryDate, delivery_slot: input.deliverySlot,
      recipient_name: input.recipientName, recipient_phone: recipientPhone ?? "",
      address_line: input.address, pincode: input.pincode,
      card_message: input.cardMessage || "", customer_note: input.note || "", call_requested: input.callRequested,
      size_price_paise: size.price_paise, delivery_fee_paise: area.fee_paise,
      discount_paise: offer.discount, offer_id: offer.offerId ?? "",
      vessel, respond_by: respondBy,
      items: lines.map((l) => ({ item_id: l.itemId, qty: l.qty })),
    },
  });
  if (error || !data?.[0]) {
    console.error("create_order failed", error);
    return { ok: false, error: error?.message.includes("capacity") ? "That basket is over its size. Please remove something." : "Something went wrong saving your request. Please try again." };
  }
  const { id, ref, tracking_token } = data[0] as { id: number; ref: string; tracking_token: string };

  const basket = input.presetSlug ? catalog.presets.find((p) => p.id === presetId)!.name : `Build your own · ${size.name}`;
  const link = `${env().NEXT_PUBLIC_SITE_URL}/track/${tracking_token}`;
  await Promise.all([
    sendWhatsApp(phone, "vb_request_received", [firstName(input.customerName), ref, prettyDate(input.deliveryDate), link], id),
    notifyOwnerNewRequest(ref, basket, prettyDate(input.deliveryDate), settings.respond_within_hours, id, input.callRequested),
  ]);
  return { ok: true, token: tracking_token, ref };
}

async function notifyOwnerNewRequest(ref: string, basket: string, date: string, hours: number, orderId: number, call: boolean) {
  const e = env();
  const jobs: Promise<unknown>[] = [];
  if (e.OWNER_WHATSAPP) jobs.push(sendWhatsApp(e.OWNER_WHATSAPP, "vb_owner_new_request", [ref, basket, date, String(hours)], orderId));
  if (e.OWNER_EMAIL) {
    jobs.push(sendEmail(e.OWNER_EMAIL, `New request ${ref}${call ? " (call requested)" : ""}`,
      `<p>${basket} for ${date}.</p><p>Please respond within ${hours} hours.</p><p><a href="${e.NEXT_PUBLIC_SITE_URL}/admin">Open the dashboard</a></p>`, orderId));
  }
  await Promise.all(jobs);
}

// ─────────────────────────────────────────────────────────────────────────
// Owner: accept / decline / move stages
// ─────────────────────────────────────────────────────────────────────────

function payByFor(deliveryDate: string, payBeforePrepDays: number): string {
  const due = addDays(deliveryDate, -payBeforePrepDays);
  const today = todayIST();
  return due < today ? today : due;
}

// Payment link expiry: end of the due day in India, and at least 12 hours from now.
function linkExpiry(payBy: string): Date {
  const endOfDay = new Date(payBy + "T23:59:00+05:30");
  const minimum = new Date(Date.now() + 12 * 3600_000);
  return endOfDay > minimum ? endOfDay : minimum;
}

async function issuePaymentLink(o: OrderRow, amountPaise: number, payBy: string, purpose: "order" | "change", changeId?: number) {
  const link = await createPaymentLink({
    amountPaise,
    reference: purpose === "order" ? o.ref : `${o.ref}-C${changeId}`,
    description: purpose === "order" ? `${basketName(o)} for ${prettyDate(o.delivery_date)}` : `Changes to ${o.ref}`,
    expireBy: linkExpiry(payBy),
    customer: { name: o.customers.name, phone: o.customers.phone, email: o.customers.email },
    callbackUrl: trackUrl(o),
    notes: { order_id: String(o.id), ref: o.ref, purpose },
  });
  const { error } = await adminDb().from("payments").insert({
    order_id: o.id, change_id: changeId ?? null, purpose, provider_link_id: link.id, amount_paise: amountPaise,
    status: "created", expires_at: linkExpiry(payBy).toISOString(),
  });
  if (error) throw new Error(error.message);
  return link;
}

export async function acceptOrder(id: number, opts: { useCredit: boolean }): Promise<Result> {
  const o = await loadOrder(id);
  if (!o || o.status !== "requested") return { ok: false, error: "This request has already been answered." };
  const settings = await getSettings();
  const db = adminDb();

  let creditUsed = 0;
  if (opts.useCredit) {
    const { data: bal } = await db.from("customer_credit").select("balance_paise").eq("customer_id", o.customers.id).maybeSingle();
    creditUsed = Math.min(bal?.balance_paise ?? 0, o.total_paise);
    if (creditUsed > 0) {
      await db.from("store_credit_ledger").insert({ customer_id: o.customers.id, amount_paise: -creditUsed, reason: `Used on ${o.ref}`, order_id: o.id });
    }
  }
  const amount = o.total_paise - creditUsed;
  const payBy = payByFor(o.delivery_date, settings.pay_before_prep_days);

  if (amount === 0) {
    await transition(id, "accepted", "owner", "Fully covered by store credit", { pay_by: payBy, credit_used_paise: creditUsed, paid_at: new Date().toISOString() });
    await sendWhatsApp(o.customers.phone, "vb_payment_received", [firstName(o.customers.name), rupees(0) + " (store credit)", o.ref, prettyDate(payBy), trackUrl(o)], id);
    return { ok: true };
  }

  const link = await issuePaymentLink(o, amount, payBy, "order");
  await transition(id, "accepted", "owner", null, { pay_by: payBy, payment_link_url: link.short_url, credit_used_paise: creditUsed });
  await sendWhatsApp(o.customers.phone, "vb_order_confirmed",
    [firstName(o.customers.name), o.ref, prettyDate(o.delivery_date), rupees(amount), prettyDate(payBy), link.short_url], id);
  return { ok: true };
}

export async function declineOrder(id: number): Promise<Result> {
  const o = await loadOrder(id);
  if (!o || o.status !== "requested") return { ok: false, error: "This request has already been answered." };
  await transition(id, "declined", "owner", null, { close_reason: "Fully booked" });
  await sendWhatsApp(o.customers.phone, "vb_order_declined",
    [firstName(o.customers.name), prettyDate(o.delivery_date), o.ref, env().NEXT_PUBLIC_SITE_URL], id);
  return { ok: true };
}

const STAGES = ["prepping", "arranging", "shipping", "delivered"] as const;
export type Stage = (typeof STAGES)[number];

export async function moveToStage(id: number, to: Stage): Promise<Result> {
  const o = await loadOrder(id);
  if (!o) return { ok: false, error: "Order not found." };
  if (to === "prepping" && !o.paid_at) return { ok: false, error: "Waiting for payment before prepping can start." };
  try {
    await transition(id, to, "owner", null);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "That step isn't possible from here." };
  }
  const name = firstName(o.customers.name);
  const link = trackUrl(o);
  if (to === "prepping") await sendWhatsApp(o.customers.phone, "vb_prepping", [o.ref, o.recipient_name], id);
  if (to === "arranging") await sendWhatsApp(o.customers.phone, "vb_arranging", [o.ref, link], id);
  if (to === "shipping") await sendWhatsApp(o.customers.phone, "vb_shipping", [`${name}, ${basketName(o)}`, o.recipient_name], id);
  if (to === "delivered") await sendWhatsApp(o.customers.phone, "vb_delivered", [basketName(o), link + "#rate"], id);
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────
// Payments (called only from the verified Razorpay webhook)
// ─────────────────────────────────────────────────────────────────────────

export async function recordPayment(linkId: string, paymentId: string, amountPaise: number): Promise<void> {
  const db = adminDb();
  const { data: pay } = await db.from("payments").select("*").eq("provider_link_id", linkId).maybeSingle();
  if (!pay || pay.status === "paid") return; // unknown link, or already handled
  if (amountPaise !== pay.amount_paise) console.warn(`Amount mismatch on ${linkId}: ${amountPaise} vs ${pay.amount_paise}`);
  const paidAt = new Date().toISOString();
  await db.from("payments").update({ status: "paid", provider_payment_id: paymentId, paid_at: paidAt }).eq("id", pay.id);

  const o = await loadOrder(pay.order_id);
  if (!o) return;

  if (pay.purpose === "change") {
    await db.from("order_changes").update({ status: "paid", resolved_at: paidAt }).eq("id", pay.change_id);
    return;
  }
  if (o.status !== "accepted") {
    // Paid after the order closed (e.g. expired a moment earlier): refund in full automatically.
    await refundPayment(paymentId, amountPaise, { ref: o.ref, reason: "Order no longer open" });
    await db.from("refunds").insert({ order_id: o.id, payment_id: pay.id, kind: "cash", pct: 100, amount_paise: amountPaise, status: "pending" });
    return;
  }
  const startNow = (o.pay_by ?? todayIST()) <= todayIST();
  await transition(o.id, startNow ? "prepping" : null, "system", "Payment received", { paid_at: paidAt });

  const prepDay = startNow ? "today" : prettyDate(o.pay_by!);
  await sendWhatsApp(o.customers.phone, "vb_payment_received", [firstName(o.customers.name), rupees(amountPaise), o.ref, prepDay, trackUrl(o)], o.id);
  if (o.customers.email) {
    const lines = [{ label: `${basketName(o)} (${o.basket_sizes.name})`, amount: rupees(o.size_price_paise) }];
    if (o.delivery_fee_paise) lines.push({ label: "Delivery", amount: rupees(o.delivery_fee_paise) });
    if (o.discount_paise) lines.push({ label: "Offer", amount: "−" + rupees(o.discount_paise) });
    if (o.credit_used_paise) lines.push({ label: "Store credit", amount: "−" + rupees(o.credit_used_paise) });
    await sendEmail(o.customers.email, `Your bill for ${o.ref} · The Velvet Bow`, billHtml({
      ref: o.ref, customer: firstName(o.customers.name), basket: basketName(o), deliveryDate: prettyDate(o.delivery_date),
      recipient: o.recipient_name, lines, total: rupees(amountPaise), paidOn: prettyDateTime(paidAt), paymentId, trackUrl: trackUrl(o),
    }), o.id);
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Cancelling
// ─────────────────────────────────────────────────────────────────────────

async function paidOrderPayments(orderId: number) {
  const { data } = await adminDb().from("payments").select("id, provider_payment_id, amount_paise")
    .eq("order_id", orderId).eq("purpose", "order").eq("status", "paid");
  return (data ?? []) as { id: number; provider_payment_id: string | null; amount_paise: number }[];
}

async function refundCash(o: OrderRow, amount: number, pct: number) {
  let left = amount;
  for (const p of await paidOrderPayments(o.id)) {
    if (left <= 0) break;
    const part = Math.min(left, p.amount_paise);
    let providerId: string | null = null;
    if (p.provider_payment_id && !p.provider_payment_id.startsWith("manual_")) {
      providerId = (await refundPayment(p.provider_payment_id, part, { ref: o.ref })).id;
    }
    await adminDb().from("refunds").insert({
      order_id: o.id, payment_id: p.id, kind: "cash", pct, amount_paise: part,
      provider_refund_id: providerId, status: providerId ? "pending" : "processed",
    });
    left -= part;
  }
  return amount - left;
}

export async function customerCancel(token: string, choice: RefundChoice | null): Promise<Result<{ message: string }>> {
  const o = await loadOrderByToken(token);
  if (!o) return { ok: false, error: "Order not found." };
  const s = await getSettings();
  const terms = cancellationTerms(o.status, Boolean(o.paid_at), o.total_paise, { cash: s.prepping_refund_pct, credit: s.prepping_credit_pct });
  if (!terms.allowed) return { ok: false, error: terms.reason ?? "This order can't be cancelled now." };

  let message = "Nothing was charged.";
  if (terms.options.length) {
    const pick = terms.options.find((x) => x.kind === (choice ?? terms.options[0].kind));
    if (!pick) return { ok: false, error: "Please choose how you'd like your money back." };
    if (pick.kind === "cash") {
      const pct = o.status === "prepping" ? s.prepping_refund_pct : 100;
      await refundCash(o, pick.amount, pct);
      message = `A refund of ${rupees(pick.amount)} is on its way to your original payment method (usually 5–7 working days).`;
    } else {
      await adminDb().from("store_credit_ledger").insert({ customer_id: o.customers.id, amount_paise: pick.amount, reason: `Cancelled ${o.ref}`, order_id: o.id });
      await adminDb().from("refunds").insert({ order_id: o.id, kind: "store_credit", pct: s.prepping_credit_pct, amount_paise: pick.amount, status: "processed" });
      message = `${rupees(pick.amount)} has been added as store credit for your next basket.`;
    }
  }
  await transition(o.id, "cancelled", "customer", null, { close_reason: "Cancelled by customer" });
  await sendWhatsApp(o.customers.phone, "vb_cancelled", [firstName(o.customers.name), o.ref, message], o.id);
  return { ok: true, message };
}

export async function ownerCancel(id: number, reason: string): Promise<Result> {
  const o = await loadOrder(id);
  if (!o || !["requested", "accepted", "prepping"].includes(o.status)) return { ok: false, error: "This order can't be cancelled at this stage." };
  let message = "Nothing was charged.";
  if (o.paid_at) {
    const paid = (await paidOrderPayments(o.id)).reduce((n, p) => n + p.amount_paise, 0);
    await refundCash(o, paid, 100);
    if (o.credit_used_paise) {
      await adminDb().from("store_credit_ledger").insert({ customer_id: o.customers.id, amount_paise: o.credit_used_paise, reason: `Returned from ${o.ref}`, order_id: o.id });
    }
    message = `You'll receive a full refund of ${rupees(paid)} (usually 5–7 working days). We're very sorry.`;
  }
  await transition(id, "cancelled", "owner", reason || null, { close_reason: reason || "Cancelled by us" });
  await sendWhatsApp(o.customers.phone, "vb_cancelled", [firstName(o.customers.name), o.ref, message], id);
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────
// Changes while arranging, and feedback
// ─────────────────────────────────────────────────────────────────────────

export async function requestChange(token: string, text: string): Promise<Result> {
  const o = await loadOrderByToken(token);
  if (!o) return { ok: false, error: "Order not found." };
  if (o.status !== "arranging") return { ok: false, error: "Changes can be requested while your basket is being arranged." };
  const clean = text.trim().slice(0, 1000);
  if (clean.length < 3) return { ok: false, error: "Please tell us what you'd like to change." };
  const db = adminDb();
  const { count } = await db.from("order_changes").select("id", { count: "exact", head: true }).eq("order_id", o.id);
  if ((count ?? 0) >= 5) return { ok: false, error: "Please message us on WhatsApp for further changes." };
  await db.from("order_changes").insert({ order_id: o.id, request_text: clean });
  const e = env();
  if (e.OWNER_EMAIL) await sendEmail(e.OWNER_EMAIL, `Change request on ${o.ref}`, `<p>${clean.replace(/</g, "&lt;")}</p><p><a href="${e.NEXT_PUBLIC_SITE_URL}/admin/orders">Open orders</a></p>`, o.id);
  return { ok: true };
}

export async function resolveChange(changeId: number, action: "approve" | "reject" | "charge", extraPaise = 0): Promise<Result> {
  const db = adminDb();
  const { data: ch } = await db.from("order_changes").select("*").eq("id", changeId).maybeSingle();
  if (!ch || ch.status !== "requested") return { ok: false, error: "Already handled." };
  const o = await loadOrder(ch.order_id);
  if (!o) return { ok: false, error: "Order not found." };
  if (action === "charge") {
    if (extraPaise < 100) return { ok: false, error: "Enter the extra amount." };
    const link = await issuePaymentLink(o, extraPaise, todayIST(), "change", changeId);
    await db.from("order_changes").update({ status: "approved", extra_paise: extraPaise, resolved_at: new Date().toISOString() }).eq("id", changeId);
    await sendWhatsApp(o.customers.phone, "vb_change_payment", [firstName(o.customers.name), o.ref, rupees(extraPaise), link.short_url], o.id);
    return { ok: true };
  }
  await db.from("order_changes").update({ status: action === "approve" ? "approved" : "rejected", resolved_at: new Date().toISOString() }).eq("id", changeId);
  return { ok: true };
}

export async function submitFeedback(orderId: number, rating: number, comment: string): Promise<Result> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: "Please choose 1 to 5 stars." };
  const db = adminDb();
  const { error } = await db.from("feedback").insert({ order_id: orderId, rating, comment: comment.trim().slice(0, 2000) || null });
  if (error) return { ok: false, error: error.code === "23505" ? "Thank you, we already have your rating." : "Couldn't save your rating." };
  const e = env();
  if (rating <= 3 && e.OWNER_EMAIL) {
    await sendEmail(e.OWNER_EMAIL, `A ${rating}-star rating needs a reply`, `<p>${(comment || "(no comment)").replace(/</g, "&lt;")}</p><p><a href="${e.NEXT_PUBLIC_SITE_URL}/admin/feedback">Open feedback</a></p>`, orderId);
  }
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────
// Owner: phone or rush order
// ─────────────────────────────────────────────────────────────────────────

export const phoneOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  customerPhone: z.string().trim().min(8).max(20),
  customerEmail: z.string().trim().email().max(120).optional().or(z.literal("")),
  recipientName: z.string().trim().min(1).max(80),
  address: z.string().trim().min(5).max(400),
  pincode: z.string().trim().regex(/^\d{6}$/),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  basket: z.string().min(1), // "preset:<slug>" or "size:<code>"
  rushFeePaise: z.number().int().min(0).max(10_000_00).default(0),
  notes: z.string().trim().max(1500).optional().or(z.literal("")),
  cardMessage: z.string().trim().max(500).optional().or(z.literal("")),
  alreadyPaid: z.boolean().default(false),
});

export async function createPhoneOrder(raw: unknown): Promise<Result<{ ref: string }>> {
  const parsed = phoneOrderSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please fill in " + (parsed.error.issues[0]?.path.join(" ") || "the form") + "." };
  const i = parsed.data;
  const phone = normalisePhone(i.customerPhone);
  if (!phone) return { ok: false, error: "Check the customer's WhatsApp number." };
  if (i.deliveryDate < todayIST()) return { ok: false, error: "The delivery date is in the past." };

  const [settings, catalog] = await Promise.all([getSettings(), getCatalog()]);
  const [kind, key] = i.basket.split(":");
  const preset = kind === "preset" ? catalog.presets.find((p) => p.slug === key) : undefined;
  const size = preset ? catalog.sizes.find((s) => s.id === preset.size_id) : catalog.sizes.find((s) => s.code === key);
  if (!size) return { ok: false, error: "Choose a basket." };
  const { data: area } = await adminDb().from("delivery_areas").select("fee_paise").eq("pincode", i.pincode).maybeSingle();

  const isRush = i.deliveryDate < addDays(todayIST(), settings.min_lead_days);
  const fee = (area?.fee_paise ?? 0) + (isRush ? i.rushFeePaise : 0);
  const { data, error } = await adminDb().rpc("create_order", {
    p: {
      actor: "owner", source: "phone", status: "accepted", is_rush: isRush,
      customer_name: i.customerName, customer_phone: phone, customer_email: i.customerEmail || "",
      size_id: size.id, preset_id: preset?.id ?? "",
      delivery_date: i.deliveryDate, recipient_name: i.recipientName, address_line: i.address, pincode: i.pincode,
      card_message: i.cardMessage || "", customer_note: i.notes || "",
      owner_note: isRush && i.rushFeePaise ? `Rush fee ${rupees(i.rushFeePaise)}` : "",
      size_price_paise: size.price_paise, delivery_fee_paise: fee,
      vessel: preset?.vessel ?? size.vessel, respond_by: new Date().toISOString(),
      items: (preset?.items ?? []).map((x) => ({ item_id: x.item_id, qty: x.qty })),
    },
  });
  if (error || !data?.[0]) return { ok: false, error: error?.message ?? "Couldn't save the order." };
  const { id, ref } = data[0] as { id: number; ref: string };
  const o = (await loadOrder(id))!;
  const payBy = payByFor(o.delivery_date, settings.pay_before_prep_days);

  if (i.alreadyPaid) {
    const paidAt = new Date().toISOString();
    await adminDb().from("payments").insert({ order_id: id, purpose: "order", provider: "manual", provider_payment_id: `manual_${ref}`, amount_paise: o.total_paise, status: "paid", paid_at: paidAt });
    await transition(id, payBy <= todayIST() ? "prepping" : null, "owner", "Paid by UPI or cash", { pay_by: payBy, paid_at: paidAt });
    await sendWhatsApp(phone, "vb_payment_received", [firstName(i.customerName), rupees(o.total_paise), ref, payBy <= todayIST() ? "today" : prettyDate(payBy), trackUrl(o)], id);
  } else {
    const link = await issuePaymentLink(o, o.total_paise, payBy, "order");
    await transition(id, null, "owner", null, { pay_by: payBy, payment_link_url: link.short_url });
    await sendWhatsApp(phone, "vb_order_confirmed", [firstName(i.customerName), ref, prettyDate(o.delivery_date), rupees(o.total_paise), prettyDate(payBy), link.short_url], id);
  }
  return { ok: true, ref };
}
