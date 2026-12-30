"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { BasketIcon, DotsIcon, InboxIcon, ListIcon } from "@/components/Icons";

const MAIN = [
  { href: "/admin", label: "Requests", icon: InboxIcon },
  { href: "/admin/orders", label: "Orders", icon: BasketIcon },
  { href: "/admin/shopping", label: "Shopping", icon: ListIcon },
  { href: "/admin/more", label: "More", icon: DotsIcon },
];
const MORE = [
  { href: "/admin/new", label: "+ Phone or rush order" },
  { href: "/admin/items", label: "Items & options" },
  { href: "/admin/offers", label: "Offers" },
  { href: "/admin/month", label: "This month" },
  { href: "/admin/feedback", label: "Feedback" },
  { href: "/admin/settings", label: "Settings" },
];

// Lights up the instant it is tapped, before the next page arrives.
function Tab({ on, label, icon, badge }: { on: boolean; label: string; icon: React.ReactNode; badge: number }) {
  const { pending } = useLinkStatus();
  const lit = on || pending;
  return (
    <span className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[12px] active:bg-plum-soft ${lit ? "text-plum" : "text-faint"} ${pending ? "bg-plum-soft" : ""}`}>
      {icon}
      {label}
      {badge > 0 && <span className="absolute right-[calc(50%-22px)] top-2 min-w-5 rounded-full bg-plum px-1.5 text-center text-[11px] leading-5 text-white">{badge}</span>}
    </span>
  );
}

export function AdminNav({ requests }: { requests: number }) {
  const path = usePathname();
  const isOn = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  const moreOn = MORE.some((m) => path.startsWith(m.href)) || path === "/admin/more";
  return (
    <>
      {/* Phone: bottom tab bar */}
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <ul className="grid grid-cols-4">
          {MAIN.map(({ href, label, icon: Icon }) => {
            const on = href === "/admin/more" ? moreOn : isOn(href);
            return (
              <li key={href}>
                <Link href={href} aria-current={on ? "page" : undefined} className="block">
                  <Tab on={on} label={label} icon={<Icon />} badge={href === "/admin" ? requests : 0} />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Larger screens: side menu */}
      <nav aria-label="Dashboard" className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 bg-plum-deep p-5 text-white md:flex">
        <p className="mb-6 font-display text-[24px] font-semibold">The Velvet Bow</p>
        {[...MAIN.filter((m) => m.href !== "/admin/more"), { href: "/admin/orders/history", label: "Order history" }, ...MORE].map(({ href, label }) => (
          <Link key={href} href={href} className={`flex min-h-11 items-center justify-between rounded-xl px-3 text-[15px] ${(href === "/admin/orders" ? path === href : isOn(href)) ? "bg-white text-plum-deep" : "text-[#E9DDF0]"}`}>
            {label}{href === "/admin" && requests > 0 && <span className="rounded-full bg-[#B57AC9] px-2 text-[12px] text-white">{requests}</span>}
          </Link>
        ))}
      </nav>
    </>
  );
}
