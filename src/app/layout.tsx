import type { Metadata, Viewport } from "next";
import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "./globals.css";
import { SITE_URL } from "@/lib/public-env";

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
    <html lang="en-IN">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
