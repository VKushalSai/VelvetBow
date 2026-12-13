// WhatsApp templates. Each must be created and approved in Meta's WhatsApp Manager
// with the same name and the same numbered placeholders, category "Utility".
// The text here is used for the notifications log and for "log only" mode.
export const TEMPLATES = {
  vb_request_received: "Hi {{1}}, thank you for your request {{2}} for {{3}}. We read every request ourselves and will confirm within 48 hours. Nothing has been charged yet. Track it here: {{4}}",
  vb_order_confirmed: "Hi {{1}}, your basket {{2}} is confirmed for {{3}}. Please pay {{4}} by {{5}} so we can begin: {{6}}",
  vb_order_declined: "Hi {{1}}, we're so sorry, we're fully booked on {{2}} and can't take {{3}}. Nothing was charged. Please choose another date here: {{4}}",
  vb_payment_received: "Thank you, {{1}}. We've received {{2}} for {{3}}. We begin sourcing your basket on {{4}}. Track it here: {{5}}",
  vb_prepping: "{{1}}: we've started sourcing the freshest pieces for your basket for {{2}}.",
  vb_arranging: "{{1}}: your basket is being arranged now. Want to swap or add anything? Tell us here: {{2}}",
  vb_shipping: "{{1}} is on its way to {{2}}.",
  vb_delivered: "{{1}} has been delivered. How did we do? Reply with a number from 1 to 5, or rate it here: {{2}}",
  vb_payment_reminder: "Hi {{1}}, a gentle reminder to pay {{2}} for {{3}} by {{4}} so we can begin: {{5}}",
  vb_expired_unpaid: "Hi {{1}}, we didn't receive payment for {{2}}, so the date has been released. Nothing was charged. You're welcome to request again: {{3}}",
  vb_cancelled: "Hi {{1}}, {{2}} has been cancelled. {{3}}",
  vb_change_payment: "Hi {{1}}, the changes you asked for on {{2}} come to {{3}}. Pay here: {{4}}",
  vb_owner_new_request: "New request {{1}}: {{2}} for {{3}}. Please respond within {{4}} hours.",
} as const;

export type TemplateName = keyof typeof TEMPLATES;

export function renderTemplate(name: TemplateName, params: string[]): string {
  return TEMPLATES[name].replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n) - 1] ?? "");
}
