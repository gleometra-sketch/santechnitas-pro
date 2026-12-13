import { test } from "node:test";
import assert from "node:assert/strict";
import { addMonthsKey, dateField, normPlate, parseDateInput, parseKmInput, parseRepairInput, splitPlate } from "../../src/lib/telegram/autoParse";
import { carCardText, carKeyboard, carListView, categoryKeyboard, dateActionKeyboard, dateMenuKeyboard, historyText, worstLevel } from "../../src/lib/telegram/autoView";
import type { CarRow } from "../../src/lib/cars/logic";
import type { InlineButton } from "../../src/lib/telegram/api";

const cbData = (b: InlineButton): string => ("callback_data" in b ? b.callback_data : "");

const TODAY = "2026-12-11";
const car = (o: Partial<CarRow> = {}): CarRow => ({
  id: "00000000-0000-4000-8000-000000000001", name: "VW <Caddy>", plate: "ABC 123", vin: null, driver_id: null, active: true, needs_km: false,
  km: 100_000, km_date: "2026-12-10", oil_last_km: 95_000, oil_interval_km: 10_000, oil_warn_km: 1_000, reminder_days: 14,
  inspection_until: "2027-08-01", road_tax_until: null, insurance_until: null, kasko_until: null, kasko_policy: null, insurance_policy: "P-1", ...o,
});

test("parseKmInput", () => {
  assert.equal(parseKmInput("154300"), 154300);
  assert.equal(parseKmInput(" 154 300 km "), 154300);
  assert.equal(parseKmInput("154.300"), 154300);
  assert.equal(parseKmInput("abc"), null);
  assert.equal(parseKmInput("0"), null);
  assert.equal(parseKmInput("12 apie"), null);
  assert.equal(parseKmInput("99999999"), null);
});

test("parseDateInput", () => {
  assert.equal(parseDateInput("2027-05-14"), "2027-05-14");
  assert.equal(parseDateInput("2027.5.4"), "2027-05-04");
  assert.equal(parseDateInput("2027-02-30"), null);
  assert.equal(parseDateInput("rytoj"), null);
});

test("parseRepairInput", () => {
  assert.deepEqual(parseRepairInput("85 Stabdžių kaladėlės"), { cost: 85, title: "Stabdžių kaladėlės" });
  assert.deepEqual(parseRepairInput("120,5 € padangų   montavimas"), { cost: 120.5, title: "padangų montavimas" });
  assert.equal(typeof parseRepairInput("Stabdžiai 85"), "string");
  assert.equal(typeof parseRepairInput("85"), "string");
  assert.equal(typeof parseRepairInput("5000000 x"), "string");
  assert.equal(typeof parseRepairInput(`10 ${"a".repeat(201)}`), "string");
});

test("addMonthsKey nepersistumia mėnesio pabaigos", () => {
  assert.equal(addMonthsKey("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonthsKey("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonthsKey("2026-12-11", 6), "2027-06-11");
  assert.equal(addMonthsKey("2026-12-11", 24), "2028-12-11");
});

test("splitPlate: numeris su tarpu ir be", () => {
  const plates = ["ABC 123", "XYZ999"];
  assert.deepEqual(splitPlate("abc123 85 Stabdžiai", plates), { plate: "abc123", rest: "85 Stabdžiai" });
  assert.deepEqual(splitPlate("ABC 123 85 Stabdžiai", plates), { plate: "ABC 123", rest: "85 Stabdžiai" });
  assert.deepEqual(splitPlate("xyz999", plates), { plate: "xyz999", rest: "" });
  assert.equal(splitPlate("QQQ111 5", plates), null);
  assert.equal(normPlate("ab-c 12"), "ABC12");
});

test("sąrašas: rūšiuoja pagal blogumą, riboja mygtukus, ištrina HTML", () => {
  const bad = car({ id: "00000000-0000-4000-8000-000000000002", name: "Senas", inspection_until: "2026-11-01" });
  const v = carListView([car(), bad], TODAY);
  assert.ok(v.text.indexOf("Senas") < v.text.indexOf("VW"));
  assert.ok(v.text.includes("VW &lt;Caddy&gt;"));
  assert.equal(v.markup!.inline_keyboard.length, 2);
  assert.match(cbData(v.markup!.inline_keyboard[0][0]), /^ac:/);
  const many = Array.from({ length: 30 }, (_, i) => car({ id: `00000000-0000-4000-8000-${String(i + 10).padStart(12, "0")}` }));
  assert.equal(carListView(many, TODAY).markup!.inline_keyboard.length, 20);
  assert.match(carListView([], TODAY).text, /dar nėra/);
  assert.equal(worstLevel(bad, TODAY), "expired");
});

test("kortelė ir klaviatūros telpa į Telegram ribas", () => {
  const txt = carCardText(car(), TODAY, [{ id: "r", carId: "c", category: "repair", date: "2026-12-01", km: 1, title: "Stabdžiai <x>", vendor: null, notes: null, cost: 85 }], 85, "✅ gerai");
  assert.match(txt, /Stabdžiai &lt;x&gt;/);
  assert.match(txt, /Polisas P-1/);
  const id = car().id;
  const kbs = [carKeyboard(id, [{ text: "u", callback_data: `ur:${id}` }]), categoryKeyboard(id), dateMenuKeyboard(id), dateActionKeyboard(id, "k")];
  for (const kb of kbs) for (const row of kb.inline_keyboard) for (const b of row) {
    assert.ok(Buffer.byteLength(cbData(b)) <= 64, cbData(b));
    assert.ok(b.text.length > 0 && b.text.length <= 60);
  }
  assert.equal(dateField("k")?.col, "kasko_until");
  assert.equal(dateField("x"), undefined);
  assert.match(historyText(car(), []), /dar nėra/);
});
