// Values that are safe to ship to the browser.
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const BUSINESS_PHONE = process.env.NEXT_PUBLIC_BUSINESS_PHONE ?? "+919840098700";
export const BUSINESS_PHONE_DISPLAY = BUSINESS_PHONE.replace(/^\+91(\d{5})(\d{5})$/, "$1 $2");
export const WHATSAPP_LINK = `https://wa.me/${BUSINESS_PHONE.replace(/\D/g, "")}`;
export const TEL_LINK = `tel:${BUSINESS_PHONE}`;
