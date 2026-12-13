import { adminDb } from "@/lib/supabase/admin";
import { Title } from "../ui";
import { ItemsManager } from "./ItemsManager";

export default async function Items() {
  const db = adminDb();
  const [{ data: cats }, { data: items }] = await Promise.all([
    db.from("categories").select("id, name").order("sort"),
    db.from("items").select("id, category_id, name, slot_weight, figure_kind, figure_color, active").eq("archived", false).order("name"),
  ]);
  return (
    <>
      <Title sub="What customers can pick in Build your own. Hide an item when it's out of season; it comes back with one tap. Removing keeps it on past orders and bills.">Items &amp; options</Title>
      <ItemsManager categories={(cats ?? []) as { id: number; name: string }[]} items={(items ?? []) as { id: number; category_id: number; name: string; slot_weight: number; figure_kind: string; figure_color: string; active: boolean }[]} />
    </>
  );
}
