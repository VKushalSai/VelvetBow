import Link from "next/link";
import { Title } from "../ui";

const LINKS = [
  ["/admin/orders/history", "Order history", "Every finished order, with totals and what sells best"],
  ["/admin/new", "Phone or rush order", "For orders agreed on a call"],
  ["/admin/items", "Items & options", "Add, hide or remove what customers can pick"],
  ["/admin/offers", "Offers", "Festival discounts with dates"],
  ["/admin/month", "This month", "Revenue, margin, orders and costs"],
  ["/admin/feedback", "Feedback", "Ratings and comments"],
  ["/admin/settings", "Settings", "Two-step sign-in, blocked dates"],
];
export default function More() {
  return (
    <>
      <Title>More</Title>
      <ul className="flex flex-col gap-2">
        {LINKS.map(([href, t, d]) => (
          <li key={href}><Link href={href} className="flex min-h-16 flex-col justify-center rounded-2xl bg-white px-5 py-3"><span className="text-[17px] text-plum">{t}</span><span className="text-[14px] text-muted">{d}</span></Link></li>
        ))}
      </ul>
    </>
  );
}
