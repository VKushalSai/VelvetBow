import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";
import { SiteHeader } from "@/components/SiteHeader";
import { Builder } from "./Builder";
import { saleFor } from "@/lib/sale";
import type { Offer } from "@/lib/pricing";

export const metadata: Metadata = { title: "Build your own basket" };
export const dynamic = "force-dynamic"; // data is cached in getCatalog()

export default async function BuildPage({ searchParams }: { searchParams: Promise<{ size?: string }> }) {
  const [{ sizes, categories, items, offers }, sp] = await Promise.all([getCatalog(), searchParams]);
  return (
    <>
      <SiteHeader back={{ href: "/", label: "Home" }} />
      <main>
        <Builder
          sizes={sizes.map(({ id, code, name, price_paise, capacity }) => {
            const sale = saleFor(offers as Offer[], { sizeId: id, presetId: null, price: price_paise });
            return { code, name, price_paise, capacity, salePrice: sale?.discounted ? sale.price : null, saleLabel: sale?.label ?? null };
          })}
          categories={categories.filter((c) => items.some((i) => i.category_id === c.id)).map(({ id, name }) => ({ id, name }))}
          items={items.map(({ id, category_id, name, slot_weight, figure_kind, figure_color }) => ({ id, category_id, name, slot_weight, figure_kind, figure_color }))}
          initialSize={sizes.some((s) => s.code === sp.size) ? sp.size : undefined}
        />
      </main>
    </>
  );
}
