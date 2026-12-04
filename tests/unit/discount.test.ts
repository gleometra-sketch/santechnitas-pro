import { test } from "node:test";
import assert from "node:assert/strict";
import { discountDuration, discountEstimate, discountLabel, discountProblem, normalizeCode, parseDiscount } from "../../src/lib/billing/discount";
import { promoFromSearch } from "../../src/lib/billing/promoStorage";

const raw = (over: Record<string, unknown> = {}) => ({
  id: "dsc_01hv6scyf7qdnzcdq01t2y8dx4",
  status: "active",
  enabled_for_checkout: true,
  code: "LAUKAS20",
  type: "percentage",
  amount: "20",
  currency_code: null,
  recur: false,
  maximum_recurring_intervals: null,
  expires_at: null,
  usage_limit: null,
  times_used: 0,
  restrict_to: [],
  ...over,
});
const d = (over: Record<string, unknown> = {}) => parseDiscount(raw(over))!;
const PRICE = "pri_pro_m";
const NOW = new Date("2026-12-01T10:00:00Z");

test("normalizeCode: tarpai, didžiosios raidės, netinkami simboliai", () => {
  assert.equal(normalizeCode(" laukas 20 "), "LAUKAS20");
  assert.equal(normalizeCode("LAUKAS-20"), null);
  assert.equal(normalizeCode(""), null);
  assert.equal(normalizeCode("A".repeat(33)), null);
  assert.equal(normalizeCode(5), null);
});

test("parseDiscount: tinkamas ir netinkami objektai", () => {
  const x = d();
  assert.equal(x.type, "percentage");
  assert.equal(x.amount, 20);
  assert.equal(x.enabledForCheckout, true);
  assert.equal(parseDiscount(null), null);
  assert.equal(parseDiscount(raw({ type: "weird" })), null);
  assert.equal(parseDiscount(raw({ id: 5 })), null);
  assert.equal(parseDiscount(raw({ amount: "abc" })), null);
});

test("discountProblem: galiojimas, limitas, kainų apribojimas, valiuta", () => {
  assert.equal(discountProblem(d(), PRICE, NOW), null);
  assert.match(discountProblem(d({ status: "archived" }), PRICE, NOW)!, /nebegalioja/);
  assert.match(discountProblem(d({ enabled_for_checkout: false }), PRICE, NOW)!, /nebegalioja/);
  assert.match(discountProblem(d({ expires_at: "2026-11-30T00:00:00Z" }), PRICE, NOW)!, /pasibaigė/);
  assert.equal(discountProblem(d({ expires_at: "2026-12-31T00:00:00Z" }), PRICE, NOW), null);
  assert.match(discountProblem(d({ usage_limit: 5, times_used: 5 }), PRICE, NOW)!, /limitas/);
  assert.equal(discountProblem(d({ usage_limit: 5, times_used: 4 }), PRICE, NOW), null);
  assert.match(discountProblem(d({ restrict_to: ["pri_kita"] }), PRICE, NOW)!, /netinka pasirinktam/);
  assert.equal(discountProblem(d({ restrict_to: [PRICE] }), PRICE, NOW), null);
  assert.match(discountProblem(d({ type: "flat", amount: "500", currency_code: "USD" }), PRICE, NOW)!, /eurų/);
  assert.equal(discountProblem(d({ type: "flat", amount: "500", currency_code: "EUR" }), PRICE, NOW), null);
});

test("discountLabel ir discountDuration", () => {
  assert.equal(discountLabel(d()), "−20 %");
  assert.match(discountLabel(d({ type: "flat", amount: "500", currency_code: "EUR" })), /^−5,00\s€$/);
  assert.match(discountLabel(d({ type: "flat_per_seat", amount: "100", currency_code: "EUR" })), /už kiekvieną darbuotoją/);
  assert.equal(discountDuration(d()), "taikoma pirmam apmokėjimui");
  assert.equal(discountDuration(d({ recur: true, maximum_recurring_intervals: 3 })), "taikoma pirmiems 3 apmokėjimams");
  assert.equal(discountDuration(d({ recur: true })), "taikoma visiems apmokėjimams");
});

test("discountEstimate: procentai, fiksuota suma, už vietą, ne mažiau už 0", () => {
  assert.equal(discountEstimate(d(), 40, 8), 32);
  assert.equal(discountEstimate(d({ type: "flat", amount: "500", currency_code: "EUR" }), 40, 8), 35);
  assert.equal(discountEstimate(d({ type: "flat_per_seat", amount: "100", currency_code: "EUR" }), 40, 8), 32);
  assert.equal(discountEstimate(d({ type: "flat", amount: "99900", currency_code: "EUR" }), 40, 8), 0);
  assert.equal(discountEstimate(d({ amount: "150" }), 40, 8), 0);
});

test("promoFromSearch: kodas iš nuorodos", () => {
  assert.equal(promoFromSearch("?kodas=laukas20"), "LAUKAS20");
  assert.equal(promoFromSearch("?utm_source=fb&promo=ABC123"), "ABC123");
  assert.equal(promoFromSearch("?code=NE%20GERAS%21"), null);
  assert.equal(promoFromSearch(""), null);
});
