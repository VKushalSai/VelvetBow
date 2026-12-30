import { test } from "node:test";
import assert from "node:assert/strict";
import { bestOffer, cancellationTerms, checkBasket, slotsUsed, type Offer } from "../src/lib/pricing.ts";
import { validHmac } from "../src/lib/signatures.ts";
import { normalisePhone } from "../src/lib/phone.ts";
import { rupees, toPaise } from "../src/lib/money.ts";
import { createHmac } from "node:crypto";

const items = new Map([[1, { id: 1, slotWeight: 1 }], [2, { id: 2, slotWeight: 2 }]]);

test("slots count big items twice", () => {
  assert.equal(slotsUsed([{ itemId: 1, qty: 3 }, { itemId: 2, qty: 1 }], items), 5);
});
test("basket over capacity is refused", () => {
  const r = checkBasket([{ itemId: 2, qty: 3 }], 5, items);
  assert.equal(r.ok, false);
});
test("basket exactly full is fine", () => {
  assert.deepEqual(checkBasket([{ itemId: 1, qty: 3 }, { itemId: 2, qty: 1 }], 5, items), { ok: true, used: 5 });
});
test("unknown or switched-off item is refused", () => {
  assert.equal(checkBasket([{ itemId: 99, qty: 1 }], 5, items).ok, false);
});
test("empty basket is refused", () => {
  assert.equal(checkBasket([], 5, items).ok, false);
});

const base = { active: true, size_ids: null, preset_id: null, starts_at: "2027-01-01T00:00:00Z", ends_at: "2027-01-31T00:00:00Z" };
test("best offer picks the larger discount within dates", () => {
  const offers: Offer[] = [{ ...base, id: 1, kind: "percent", value: 10 }, { ...base, id: 2, kind: "flat", value: 50000 }];
  assert.deepEqual(bestOffer(offers, { sizeId: 3, presetId: null, subtotal: 350000, now: new Date("2027-01-10") }), { offerId: 2, discount: 50000 });
});
test("offers outside dates or for another size don't apply", () => {
  const offers: Offer[] = [{ ...base, id: 1, kind: "percent", value: 10, size_ids: [1] }];
  assert.deepEqual(bestOffer(offers, { sizeId: 3, presetId: null, subtotal: 350000, now: new Date("2027-01-10") }), { offerId: null, discount: 0 });
  assert.deepEqual(bestOffer([{ ...base, id: 2, kind: "percent", value: 10 }], { sizeId: 3, presetId: null, subtotal: 350000, now: new Date("2027-03-01") }), { offerId: null, discount: 0 });
});

test("cancellation follows the agreed stages", () => {
  const pct = { cash: 75, credit: 100 };
  assert.deepEqual(cancellationTerms("requested", false, 350000, pct), { allowed: true, options: [] });
  assert.deepEqual(cancellationTerms("accepted", false, 350000, pct), { allowed: true, options: [] });
  assert.equal(cancellationTerms("accepted", true, 350000, pct).options[0].amount, 350000);
  const prep = cancellationTerms("prepping", true, 350000, pct).options;
  assert.equal(prep.find((o) => o.kind === "cash")!.amount, 262500);
  assert.equal(prep.find((o) => o.kind === "store_credit")!.amount, 350000);
  assert.equal(cancellationTerms("arranging", true, 350000, pct).allowed, false);
  assert.equal(cancellationTerms("shipping", true, 350000, pct).allowed, false);
});

test("webhook signatures: valid passes, tampered fails", () => {
  const body = '{"event":"payment_link.paid"}';
  const sig = createHmac("sha256", "s3cret").update(body).digest("hex");
  assert.equal(validHmac(body, sig, "s3cret"), true);
  assert.equal(validHmac(body + " ", sig, "s3cret"), false);
  assert.equal(validHmac(body, sig, ""), false);
  assert.equal(validHmac(body, null, "s3cret"), false);
  assert.equal(validHmac(body, "sha256=" + sig, "s3cret", "sha256="), true);
});

test("phone numbers normalise to E.164", () => {
  assert.equal(normalisePhone("98400 98700"), "+919840098700");
  assert.equal(normalisePhone("098400-98700"), "+919840098700");
  assert.equal(normalisePhone("+65 8123 4567"), "+6581234567");
  assert.equal(normalisePhone("12345"), null);
});

test("money stays in paise", () => {
  assert.equal(toPaise("₹3,500"), 350000);
  assert.equal(toPaise("12.5"), 1250);
  assert.equal(rupees(350000), "₹3,500");
  assert.equal(toPaise("-5"), 0);
});
