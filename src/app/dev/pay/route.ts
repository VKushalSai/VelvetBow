import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/supabase/admin";
import { testPaymentsAllowed } from "@/lib/razorpay";
import { recordPayment, loadOrder, trackUrl } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Test mode only: "pays" a fake payment link so the whole flow can be tried without
// Razorpay keys. Returns 404 once real keys are set or TEST_PAYMENTS is not "true" in production.
export async function GET(req: NextRequest) {
  if (!testPaymentsAllowed()) return new NextResponse("Not found", { status: 404 });
  const link = req.nextUrl.searchParams.get("link") ?? "";
  if (!link.startsWith("plink_dev_")) return new NextResponse("Not found", { status: 404 });
  const { data: pay } = await adminDb().from("payments").select("order_id, amount_paise").eq("provider_link_id", link).maybeSingle();
  if (!pay) return new NextResponse("Unknown link", { status: 404 });
  await recordPayment(link, "pay_dev_" + Math.random().toString(36).slice(2, 10), pay.amount_paise);
  const o = await loadOrder(pay.order_id);
  return NextResponse.redirect(o ? trackUrl(o) : "/");
}
