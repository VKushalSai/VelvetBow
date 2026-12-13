import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";
import { SiteHeader } from "@/components/SiteHeader";
import { Builder } from "./Builder";

export const metadata: Metadata = { title: "Build your own basket" };
export const dynamic = "force-dynamic"; // data is cached in getCatalog()

export default async function BuildPage({ searchParams }: { searchParams: Promise<{ size?: string }> }) {
  const [{ sizes, categories, items }, sp] = await Promise.all([getCatalog(), searchParams]);
  return (
    <>
      <SiteHeader back={{ href: "/", label: "Home" }} />
      <main>
        <Builder
          sizes={sizes.map(({ code, name, price_paise, capacity }) => ({ code, name, price_paise, capacity }))}
          categories={categories.filter((c) => items.some((i) => i.category_id === c.id)).map(({ id, name }) => ({ id, name }))}
          items={items.map(({ id, category_id, name, slot_weight, figure_kind, figure_color }) => ({ id, category_id, name, slot_weight, figure_kind, figure_color }))}
          initialSize={sizes.some((s) => s.code === sp.size) ? sp.size : undefined}
        />
      </main>
    </>
  );
}
