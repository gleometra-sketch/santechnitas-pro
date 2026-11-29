import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryLabel, isRepairCategory, calendarCarItems, carAlerts, carStatuses, daysBetween, daysToKmReminder, oilLeftKm, sortRepairs, summarizeRepairs, validateKm, type CarRow, type RepairRow } from "../../src/lib/cars/logic";

const car = (over: Partial<CarRow> = {}): CarRow => ({
  id: "c1", name: "VW Caddy", plate: "ABC 123", vin: null, driver_id: "u1", active: true, needs_km: false,
  km: 100_000, km_date: "2026-11-10", oil_last_km: 95_000, oil_interval_km: 10_000, oil_warn_km: 1_000, reminder_days: 14,
  inspection_until: null, road_tax_until: null, insurance_until: null, kasko_until: null, kasko_policy: null, insurance_policy: null, ...over,
});
const TODAY = "2026-11-14";

test("daysBetween skaičiuoja per mėnesių ribą", () => {
  assert.equal(daysBetween("2026-11-14", "2026-12-14"), 30);
  assert.equal(daysBetween("2026-11-14", "2026-11-10"), -4);
});

test("validateKm: rodmuo negali mažėti ir turi būti teigiamas", () => {
  assert.equal(validateKm(100_000, 100_000), null);
  assert.equal(validateKm(100_500, 100_000), null);
  assert.match(validateKm(99_999, 100_000) ?? "", /negali būti mažesnis/);
  assert.ok(validateKm(0, 0));
  assert.ok(validateKm(Number.NaN, 0));
});

test("tepalai: likutis ir įspėjimai", () => {
  assert.equal(oilLeftKm(car()), 5_000);
  assert.equal(carAlerts(car(), TODAY).some((a) => a.kind === "oil"), false);
  const warn = carAlerts(car({ km: 104_500 }), TODAY).find((a) => a.kind === "oil");
  assert.equal(warn?.level, "warn");
  const over = carAlerts(car({ km: 106_000 }), TODAY).find((a) => a.kind === "oil");
  assert.equal(over?.level, "expired");
});

test("terminai: pasibaigęs, artėjantis ir tolimas", () => {
  const a = carAlerts(car({ inspection_until: "2026-11-01", road_tax_until: "2026-11-20", insurance_until: "2027-06-01" }), TODAY);
  assert.equal(a.find((x) => x.kind === "inspection")?.level, "expired");
  assert.equal(a.find((x) => x.kind === "road_tax")?.level, "warn");
  assert.equal(a.find((x) => x.kind === "insurance"), undefined);
  assert.equal(a[0].kind, "inspection"); // pasibaigę rodomi pirmi
});

test("kilometražo priminimas", () => {
  assert.equal(daysToKmReminder(car(), TODAY), 10); // 14 - 4
  assert.equal(daysToKmReminder(car({ km_date: "2026-10-01" }), TODAY), -30); // vėluoja 30 d.
  assert.equal(daysToKmReminder(car({ needs_km: true }), TODAY), 0);
  assert.equal(daysToKmReminder(car({ active: false }), TODAY), null);
});

test("neaktyvus automobilis: terminai lieka, km ir tepalų priminimų nėra", () => {
  const a = carAlerts(car({ active: false, km: 106_000, km_date: "2026-01-01", insurance_until: "2026-11-15" }), TODAY);
  assert.deepEqual(a.map((x) => x.kind), ["insurance"]);
});

test("būsenų blokai: šeši, su data, sakiniu ir spalva", () => {
  const st = carStatuses(car({ inspection_until: "2026-11-01", road_tax_until: "2026-12-01", insurance_until: "2027-06-01", km: 104_500 }), TODAY);
  assert.deepEqual(st.map((x) => x.kind), ["inspection", "road_tax", "insurance", "kasko", "oil", "km"]);
  const by = Object.fromEntries(st.map((x) => [x.kind, x]));
  assert.deepEqual([by.inspection.value, by.inspection.detail, by.inspection.level], ["2026-11-01", "Pasibaigė prieš 13 d.", "expired"]);
  assert.deepEqual([by.road_tax.detail, by.road_tax.level], ["Liko 17 d.", "warn"]);
  assert.deepEqual([by.insurance.detail, by.insurance.level], ["Liko 199 d.", "ok"]);
  assert.equal(by.oil.level, "warn"); // liko 500 km ≤ 1000
  assert.match(by.oil.value, /500/);
  assert.equal(by.km.value.replace(/\s/g, " "), "104 500 km".replace(/\s/g, " "));
});

test("būsenų blokai: nenurodyta data, pavėluoti tepalai, neaktyvus", () => {
  const none = carStatuses(car(), TODAY)[0];
  assert.deepEqual([none.value, none.level], ["Nenurodyta", "none"]);
  const late = carStatuses(car({ km: 106_000 }), TODAY).find((x) => x.kind === "oil");
  assert.deepEqual([late?.level, late?.detail.includes("Pavėluota")], ["expired", true]);
  const off = carStatuses(car({ active: false, insurance_until: "2026-11-15" }), TODAY);
  assert.equal(off.find((x) => x.kind === "oil")?.level, "none");
  assert.equal(off.find((x) => x.kind === "km")?.level, "none");
  assert.deepEqual([off.find((x) => x.kind === "insurance")?.detail, off.find((x) => x.kind === "insurance")?.level], ["Liko 1 d.", "warn"]); // terminai lieka
  assert.equal(carStatuses(car({ insurance_until: TODAY }), TODAY)[2].detail, "Baigiasi šiandien");
});

test("kalendorius: įvestas kilometražas – automobilio nerodo visai", () => {
  // km įvestas prieš 4 d., priminimas kas 14 d. → dar neatėjo laikas
  assert.deepEqual(calendarCarItems([car()], TODAY, "u1"), []);
});

test("kalendorius: atėjus laikui vairuotojas mato kilometražo formą, kitas naudotojas – ne", () => {
  const due = car({ km_date: "2026-10-30" }); // prieš 15 d.
  const mine = calendarCarItems([due], TODAY, "u1");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].showKmForm, true);
  const other = calendarCarItems([due], TODAY, "admin");
  assert.equal(other.length, 1);
  assert.equal(other[0].showKmForm, false);
});

test("kalendorius: pirmas rodmuo dar neįvestas rodo formą", () => {
  assert.equal(calendarCarItems([car({ needs_km: true })], TODAY, "u1")[0]?.showKmForm, true);
});

test("kalendorius: kitų priminimų atveju forma nerodoma, kol kilometražo laikas neatėjo", () => {
  const r = calendarCarItems([car({ insurance_until: "2026-11-20" })], TODAY, "u1");
  assert.equal(r.length, 1);
  assert.equal(r[0].showKmForm, false);
  assert.ok(r[0].alerts.every((a) => a.kind !== "km"));
});

test("kalendorius: neaktyvus automobilis be terminų nerodomas ir formos neturi", () => {
  assert.deepEqual(calendarCarItems([car({ active: false, km_date: "2026-01-01" })], TODAY, "u1"), []);
});

test("kasko: terminas rodomas kaip kiti, pasibaigęs pirmas", () => {
  const a = carAlerts(car({ kasko_until: "2026-11-10", road_tax_until: "2026-11-20" }), TODAY);
  assert.equal(a[0].kind, "kasko");
  assert.equal(a[0].level, "expired");
  assert.match(a[0].text, /^Kasko: pasibaigė prieš 4 d\.$/);
  const st = carStatuses(car({ kasko_until: "2026-12-01" }), TODAY).find((x) => x.kind === "kasko");
  assert.deepEqual([st?.value, st?.detail, st?.level, st?.label], ["2026-12-01", "Liko 17 d.", "warn", "Kasko iki"]);
  assert.equal(carStatuses(car(), TODAY).find((x) => x.kind === "kasko")?.level, "none");
});

const rep = (over: Partial<RepairRow>): RepairRow => ({ id: "r", carId: "c1", category: "repair", date: "2026-03-01", km: null, title: "Remontas", vendor: null, notes: null, cost: 0, ...over });

test("remontai: sumos pagal metus be slankiojo kablelio paklaidų", () => {
  const rows = [
    rep({ id: "a", date: "2026-02-01", cost: 0.1 }), rep({ id: "b", date: "2026-05-01", cost: 0.2 }),
    rep({ id: "c", date: "2025-11-01", cost: 120.5 }), rep({ id: "d", date: "2024-01-01", cost: 80 }),
  ];
  const s = summarizeRepairs(rows, TODAY);
  assert.equal(s.count, 4);
  assert.equal(s.total, 200.8);
  assert.equal(s.thisYear, 0.3);
  assert.deepEqual(s.byYear.map((y) => [y.year, y.total, y.count]), [["2026", 0.3, 2], ["2025", 120.5, 1], ["2024", 80, 1]]);
});

test("remontai: tuščias sąrašas ir rikiavimas (naujausi pirmi)", () => {
  assert.deepEqual(summarizeRepairs([], TODAY), { count: 0, total: 0, thisYear: 0, byYear: [], byCategory: [] });
  const sorted = sortRepairs([rep({ id: "old", date: "2026-01-01" }), rep({ id: "new", date: "2026-06-01" }), rep({ id: "newer-km", date: "2026-06-01", km: 5 })]);
  assert.deepEqual(sorted.map((r) => r.id), ["newer-km", "new", "old"]);
});

test("išlaidų kategorijos: sumos pagal kategoriją, didžiausia pirma", () => {
  const s = summarizeRepairs([
    rep({ id: "a", category: "kasko", cost: 300 }), rep({ id: "b", category: "repair", cost: 120.5 }),
    rep({ id: "c", category: "repair", cost: 79.5 }), rep({ id: "d", category: "tires", cost: 400 }),
  ], TODAY);
  assert.deepEqual(s.byCategory.map((c) => [c.category, c.total, c.count]), [["tires", 400, 1], ["kasko", 300, 1], ["repair", 200, 2]]);
  assert.equal(categoryLabel("kasko"), "Kasko");
  assert.equal(categoryLabel("nežinoma"), "Kita");
  assert.equal(isRepairCategory("tires"), true);
  assert.equal(isRepairCategory("x"), false);
});

test("poliso numeris rodomas kasko ir draudimo bloko papildomoje eilutėje", () => {
  const st = carStatuses(car({ kasko_until: "2027-01-01", kasko_policy: "KS-123", insurance_until: "2027-02-01", insurance_policy: "OCTA-9" }), TODAY);
  assert.equal(st.find((x) => x.kind === "kasko")?.meta, "Polisas KS-123");
  assert.equal(st.find((x) => x.kind === "insurance")?.meta, "Polisas OCTA-9");
  assert.equal(carStatuses(car(), TODAY).find((x) => x.kind === "kasko")?.meta, undefined);
});
