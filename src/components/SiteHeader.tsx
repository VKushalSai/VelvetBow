import Link from "next/link";
import Image from "next/image";
import { WHATSAPP_LINK } from "@/lib/public-env";
import { WhatsAppIcon } from "./Icons";

export function SiteHeader({ back }: { back?: { href: string; label: string } }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        {back ? (
          <Link href={back.href} className="flex min-h-11 items-center gap-1 text-[15px] text-plum">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
            {back.label}
          </Link>
        ) : (
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/images/logo.jpg" alt="" width={40} height={40} className="rounded-full" priority />
            <span className="font-display text-[22px] font-semibold text-plum">The Velvet Bow</span>
          </Link>
        )}
        <nav className="hidden items-center gap-7 text-[15px] md:flex">
          <Link href="/#hampers" className="text-plum">Hampers</Link>
          <Link href="/build" className="text-plum">Build your own</Link>
          <Link href="/#return-gifts" className="text-plum">Return gifts</Link>
        </nav>
        <a href={WHATSAPP_LINK} className="flex size-11 items-center justify-center rounded-full bg-plum-soft text-plum md:w-auto md:gap-2 md:bg-plum md:px-5 md:text-white" aria-label="Message us on WhatsApp">
          <WhatsAppIcon />
          <span className="hidden md:inline">WhatsApp us</span>
        </a>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line px-5 py-10 text-[14px] text-muted">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:justify-between">
        <span>The Velvet Bow · Curated Signature Hampers · Chennai</span>
        <span className="flex gap-5"><Link href="/policies" className="underline">Policies</Link><a href={WHATSAPP_LINK} className="underline">WhatsApp</a></span>
      </div>
    </footer>
  );
}
