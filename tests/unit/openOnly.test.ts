import { test } from "node:test";
import assert from "node:assert/strict";
import { openRequests } from "../../src/lib/work/openOnly";
import type { MaterialRequestView } from "../../src/lib/work/types";

const item = (id: string, purchased: boolean) => ({ id, name: `m${id}`, quantity: 1, unit: "vnt.", purchased });
const req = (id: string, items: ReturnType<typeof item>[]): MaterialRequestView => ({ id, createdAt: "2026-11-29T10:00:00Z", comment: null, projectName: null, items });

test("openRequests: nupirktos eilutės išmetamos, prašymai be likusių dingsta", () => {
  const out = openRequests([req("a", [item("1", true), item("2", false)]), req("b", [item("3", true)]), req("c", [item("4", false)])]);
  assert.deepEqual(out.map((r) => r.id), ["a", "c"]);
  assert.deepEqual(out[0].items.map((i) => i.id), ["2"]);
});

test("openRequests: tuščias sąrašas ir visi nupirkti", () => {
  assert.deepEqual(openRequests([]), []);
  assert.deepEqual(openRequests([req("a", [item("1", true)]), req("b", [item("2", true)])]), []);
});

test("openRequests: apkarpo iki nurodyto skaičiaus po filtravimo (ne prieš)", () => {
  const list = [...Array.from({ length: 12 }, (_, i) => req(`p${i}`, [item(`x${i}`, true)])), ...Array.from({ length: 12 }, (_, i) => req(`o${i}`, [item(`y${i}`, false)]))];
  const out = openRequests(list, 10);
  assert.equal(out.length, 10);
  assert.ok(out.every((r) => r.id.startsWith("o")), "seni nepirkti prašymai turi atsirasti, nors 12 naujesnių jau nupirkti");
});

test("openRequests: nekeičia pradinio sąrašo", () => {
  const r = req("a", [item("1", true), item("2", false)]);
  openRequests([r]);
  assert.equal(r.items.length, 2);
});
