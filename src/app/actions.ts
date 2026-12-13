"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { createRequest, customerCancel, loadOrderByToken, requestChange, submitFeedback } from "@/lib/orders";
import { normalisePhone } from "@/lib/phone";
import { toPaise } from "@/lib/money";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";

export type FormState = { error?: string; done?: boolean; message?: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// Customer: send a basket request. Everything is re-checked on the server.
export async function submitRequest(_: FormState, f: FormData): Promise<FormState> {
  if (str(f, "website")) return { error: "Something went wrong." }; // honeypot for bots
  const lines = str(f, "items").split(",").filter(Boolean).map((pair) => {
    const [id, q] = pair.split(".").map(Number);
    return { itemId: id, qty: q };
  });
  const res = await createRequest({
    presetSlug: str(f, "preset") || undefined,
    sizeCode: str(f, "size") || undefined,
    lines,
    customerName: str(f, "customerName"),
    customerPhone: str(f, "customerPhone"),
    customerEmail: str(f, "customerEmail"),
    recipientName: str(f, "recipientName"),
    recipientPhone: str(f, "recipientPhone"),
    address: str(f, "address"),
    pincode: str(f, "pincode"),
    deliveryDate: str(f, "deliveryDate"),
    deliverySlot: str(f, "deliverySlot") || "morning",
    cardMessage: str(f, "cardMessage"),
    note: str(f, "note"),
    callRequested: f.get("callRequested") === "on",
    agreed: f.get("agreed") === "on",
  });
  if (!res.ok) return { error: res.error };
  redirect(`/track/${res.token}?new=1`);
}

const enquirySchema = z.object({
  name: z.string().min(2).max(80), phone: z.string().min(8).max(20), event: z.string().max(120),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")), quantity: z.number().int().min(1).max(5000),
  budget: z.number().min(0), notes: z.string().max(1500),
});

// Customer: return-gift / bulk enquiry
export async function submitEnquiry(_: FormState, f: FormData): Promise<FormState> {
  if (str(f, "website")) return { error: "Something went wrong." };
  const parsed = enquirySchema.safeParse({
    name: str(f, "name"), phone: str(f, "phone"), event: str(f, "event"), eventDate: str(f, "eventDate"),
    quantity: Number(str(f, "quantity") || 0), budget: Number(str(f, "budget") || 0), notes: str(f, "notes"),
  });
  if (!parsed.success) return { error: "Please add your name, WhatsApp number and how many pieces you need." };
  const phone = normalisePhone(parsed.data.phone);
  if (!phone) return { error: "Please check your WhatsApp number." };
  const d = parsed.data;
  const { error } = await adminDb().from("enquiries").insert({
    name: d.name, phone, event: d.event || null, event_date: d.eventDate || null, quantity: d.quantity,
    budget_per_piece_paise: d.budget ? toPaise(d.budget) : null, notes: d.notes || null,
  });
  if (error) return { error: "Couldn't send that. Please message us on WhatsApp." };
  const owner = env().OWNER_EMAIL;
  if (owner) await sendEmail(owner, `Return-gift enquiry: ${d.quantity} pieces`, `<p>${d.name} (${phone})</p><p>${d.event} ${d.eventDate}</p><p>${d.notes.replace(/</g, "&lt;")}</p>`);
  return { done: true, message: "Thank you. We'll send you a quote on WhatsApp within a day or two." };
}

// Customer: cancel from the tracking page
export async function cancelOrderAction(token: string, choice: "cash" | "store_credit" | null): Promise<FormState> {
  const res = await customerCancel(token, choice);
  return res.ok ? { done: true, message: res.message } : { error: res.error };
}

// Customer: ask for a change while arranging
export async function changeRequestAction(token: string, _: FormState, f: FormData): Promise<FormState> {
  const res = await requestChange(token, str(f, "text"));
  return res.ok ? { done: true, message: "Thank you. We'll message you if anything needs paying for." } : { error: res.error };
}

// Customer: rate after delivery
export async function rateAction(token: string, _: FormState, f: FormData): Promise<FormState> {
  const o = await loadOrderByToken(token);
  if (!o || o.status !== "delivered") return { error: "You can rate your basket once it's delivered." };
  const res = await submitFeedback(o.id, Number(str(f, "rating")), str(f, "comment"));
  return res.ok ? { done: true, message: "Thank you so much. It means a lot to us." } : { error: res.error };
}
