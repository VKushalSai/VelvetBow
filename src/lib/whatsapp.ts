import "server-only";
import { env } from "@/lib/env";
import { adminDb } from "@/lib/supabase/admin";
import { renderTemplate, type TemplateName } from "@/lib/messages";

export function whatsappConfigured(): boolean {
  const e = env();
  return Boolean(e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_NUMBER_ID);
}

// Sends a template message and records it. Never throws: a failed message
// must not undo an order change. Failures are visible in the notifications table.
export async function sendWhatsApp(to: string, template: TemplateName, params: string[], orderId?: number) {
  const db = adminDb();
  const body = renderTemplate(template, params);
  const { data: row } = await db.from("notifications")
    .insert({ order_id: orderId ?? null, channel: "whatsapp", template, to_address: to, body })
    .select("id").single();
  if (!whatsappConfigured()) {
    console.info(`[whatsapp:log-only] to ${to}: ${body}`);
    return;
  }
  try {
    const e = env();
    const res = await fetch(`https://graph.facebook.com/v21.0/${e.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${e.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to.replace(/^\+/, ""),
        type: "template",
        template: {
          name: template,
          language: { code: "en" },
          components: params.length ? [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] : [],
        },
      }),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(JSON.stringify(json?.error ?? json));
    await db.from("notifications").update({ status: "sent", sent_at: new Date().toISOString(), provider_message_id: json?.messages?.[0]?.id ?? null }).eq("id", row?.id);
  } catch (err) {
    await db.from("notifications").update({ status: "failed", error: String(err).slice(0, 500) }).eq("id", row?.id);
  }
}
