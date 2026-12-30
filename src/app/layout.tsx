import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SITE_URL } from "@/lib/public-env";

// Self-hosted and preloaded, with a matched fallback, so text never jumps when the font arrives.
const jost = localFont({
  src: [
    { path: "../../node_modules/@fontsource/jost/files/jost-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/@fontsource/jost/files/jost-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-jost", display: "swap", fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});
const cormorant = localFont({
  src: [
    { path: "../../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2", weight: "500", style: "italic" },
    { path: "../../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-cormorant", display: "swap", fallback: ["Georgia", "serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "The Velvet Bow · Curated Signature Hampers, Chennai", template: "%s · The Velvet Bow" },
  description: "Hand-made fruit, flower and gift hampers, made to order in Chennai. Choose a signature basket or build your own.",
  icons: { icon: "/images/logo.jpg" },
  openGraph: { images: ["/images/hero.jpg"], siteName: "The Velvet Bow" },
};

export const viewport: Viewport = {
  themeColor: "#4E1A63",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${jost.variable} ${cormorant.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
