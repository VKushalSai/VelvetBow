import Link from "next/link";

// Two views of the same orders. "In progress" is bright when there is work, grey when there isn't.
export function OrdersTabs({ on, active, past }: { on: "now" | "history"; active: number; past: number }) {
  const base = "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-3 text-[15px] font-medium";
  return (
    <nav aria-label="Orders" className="mb-5 flex gap-2 rounded-3xl bg-white p-1.5">
      <Link href="/admin/orders" aria-current={on === "now" ? "page" : undefined}
        className={`${base} ${on === "now" ? (active > 0 ? "bg-plum text-white" : "bg-[#ECE8EC] text-muted") : "text-plum"}`}>
        In progress <span className={`rounded-full px-2 text-[13px] ${on === "now" && active > 0 ? "bg-white text-plum" : "bg-[#ECE8EC] text-muted"}`}>{active}</span>
      </Link>
      <Link href="/admin/orders/history" aria-current={on === "history" ? "page" : undefined}
        className={`${base} ${on === "history" ? "bg-[#6F6A70] text-white" : "text-muted"}`}>
        History <span className={`rounded-full px-2 text-[13px] ${on === "history" ? "bg-white text-[#6F6A70]" : "bg-[#ECE8EC] text-muted"}`}>{past}</span>
      </Link>
    </nav>
  );
}
