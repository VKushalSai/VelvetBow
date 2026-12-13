import { getCatalog, getSettings } from "@/lib/catalog";
import { rupees } from "@/lib/money";
import { addDays, todayIST } from "@/lib/dates";
import { Title } from "../ui";
import { PhoneOrderForm } from "./PhoneOrderForm";

export default async function NewOrder() {
  const [{ sizes, presets }, settings] = await Promise.all([getCatalog(), getSettings()]);
  const sizeById = new Map(sizes.map((s) => [s.id, s]));
  const options = [
    ...presets.map((p) => ({ value: `preset:${p.slug}`, label: `${p.name} · ${sizeById.get(p.size_id)?.name} · ${rupees(sizeById.get(p.size_id)?.price_paise ?? 0)}`, price: sizeById.get(p.size_id)?.price_paise ?? 0 })),
    ...sizes.map((s) => ({ value: `size:${s.code}`, label: `Custom · ${s.name} · ${rupees(s.price_paise)}`, price: s.price_paise })),
  ];
  return (
    <>
      <Title sub="For orders agreed on a call. It skips the request step since you've already said yes, and any date is allowed. Dates under 7 days are marked rush.">Phone or rush order</Title>
      <PhoneOrderForm options={options} today={todayIST()} rushBefore={addDays(todayIST(), settings.min_lead_days)} />
    </>
  );
}
