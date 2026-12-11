import { test } from "node:test";
import assert from "node:assert/strict";
import { daysText, finish, formatDocuments, formatExpenses, formatMaterials, formatToday, MAX_MESSAGE, type DocRow } from "../../src/lib/telegram/reports";
import { parseMonthArg } from "../../src/lib/telegram/commands";

const NOW = new Date("2026-12-09T10:00:00Z");
const TODAY = "2026-12-09";

const doc = (o: Partial<DocRow> = {}): DocRow => ({ number: "S-1", title: "t", status: "sent", client: "Jonas <b>", total: 1000, sentAt: "2026-12-04T08:00:00Z", respondedAt: null, validUntil: null, ...o });

test("daysText linksniuoja", () => {
  assert.equal(daysText(0), "šiandien");
  assert.equal(daysText(1), "prieš 1 dieną");
  assert.equal(daysText(5), "prieš 5 dienas");
  assert.equal(daysText(11), "prieš 11 dienų");
  assert.equal(daysText(21), "prieš 21 dieną");
});

test("sąmatos: laukiančios, atsakytos ir HTML ištrintas", () => {
  const html = formatDocuments("estimate", [
    doc(),
    doc({ number: "S-2", status: "approved", respondedAt: "2026-12-07T08:00:00Z", total: 500 }),
    doc({ number: "S-3", status: "declined", respondedAt: "2026-12-01T08:00:00Z" }),
    doc({ number: "S-4", status: "approved", respondedAt: "2026-09-01T08:00:00Z" }),
    doc({ number: "S-5", status: "draft" }),
    doc({ number: "S-6", validUntil: "2026-12-01" }),
  ], TODAY, NOW);
  assert.match(html, /Laukia kliento atsakymo \(2\)/);
  assert.match(html, /prieš 5 dienas/);
  assert.match(html, /galiojimas pasibaigė/);
  assert.match(html, /Patvirtintos per 30 d\. \(1/);
  assert.doesNotMatch(html, /S-4/);
  assert.match(html, /Atmestos per 30 d\. \(1\)/);
  assert.match(html, /Juodraščių: 1/);
  assert.ok(html.includes("Jonas &lt;b&gt;"));
});

test("sutartys: kitokie antraštės žodžiai", () => {
  const html = formatDocuments("contract", [], TODAY, NOW);
  assert.match(html, /Sutartys/);
  assert.match(html, /Nėra sutarčių be parašo/);
});

test("medžiagos: grupuoja pagal objektą ir riboja eilutes", () => {
  assert.match(formatMaterials([], NOW), /nėra ✅/);
  const lines = Array.from({ length: 45 }, (_, i) => ({ name: `Vamzdis ${i}`, quantity: 2.5, unit: "m", project: i % 2 ? "Objektas A" : null, requester: "Petras", createdAt: "2026-12-06T08:00:00Z", comment: null }));
  const html = formatMaterials(lines, NOW);
  assert.match(html, /Reikia nupirkti \(45\)/);
  assert.match(html, /Be objekto/);
  assert.match(html, /2,5 m Vamzdis/);
  assert.match(html, /ir dar 15/);
  assert.ok(html.length <= MAX_MESSAGE);
});

test("išlaidos: mėnuo, metai, kategorijos", () => {
  const rows = [
    { carId: "a", category: "repair", date: "2026-12-02", title: "Stabdžiai", cost: 120.5 },
    { carId: "a", category: "tires", date: "2026-12-05", title: "Padangos", cost: 300 },
    { carId: "b", category: "kasko", date: "2026-03-01", title: "Kasko", cost: 400 },
  ];
  const html = formatExpenses(rows, new Map([["a", "Caddy ABC123"], ["b", "Vito"]]), "2026-12");
  assert.match(html, /2026-12:<\/b> 420,50/);
  assert.match(html, /820,50/);
  assert.match(html, /Caddy ABC123/);
  assert.match(formatExpenses([], new Map(), "2026-12"), /dar nėra/);
});

test("šiandien: tuščia ir pilna", () => {
  const empty = formatToday({ working: [], tasks: [], carAlerts: [], openMaterialItems: 0, waitingDocs: { estimates: 0, contracts: 0 }, activeWorkers: 0 }, NOW, "2026-12-09");
  assert.match(empty, /niekas nedirba/);
  assert.match(empty, /Nieko nelaukia/);
  const full = formatToday({
    working: [{ name: "Jonas", since: "2026-12-09T06:00:00Z", project: "Vilniaus g.", onBreak: true }],
    tasks: [{ title: "Montuoti <katilą>", status: "in_progress", assignee: "Jonas", project: "Vilniaus g." }, { title: "Baigtas", status: "done", assignee: null, project: null }],
    carAlerts: [{ car: "Caddy", texts: ["Techninė baigėsi"], expired: true }],
    openMaterialItems: 3, waitingDocs: { estimates: 2, contracts: 1 }, activeWorkers: 5,
  }, NOW, "2026-12-09");
  assert.match(full, /Dirba dabar \(1 iš 5\)/);
  assert.match(full, /pertrauka/);
  assert.match(full, /Montuoti &lt;katilą&gt;/);
  assert.match(full, /atlikta 1/);
  assert.match(full, /🔴 Caddy/);
});

test("finish karpo eilutės riboje", () => {
  const long = Array.from({ length: 500 }, (_, i) => `<b>eilute ${i}</b>`).join("\n");
  const f = finish(long);
  assert.ok(f.length <= MAX_MESSAGE + 2);
  assert.ok(f.endsWith("…"));
  assert.doesNotMatch(f.replace(/\n…$/, ""), /<b>eilute \d+<\/b>$/m.test(f) ? /^$/ : /<b>[^<]*$/);
});

test("parseMonthArg", () => {
  assert.equal(parseMonthArg("", TODAY), "2026-12");
  assert.equal(parseMonthArg("2026-11", TODAY), "2026-11");
  assert.equal(parseMonthArg("2026-13", TODAY), null);
  assert.equal(parseMonthArg("lapkritis", TODAY), null);
});

test("medžiagų mygtukai: tik su id, riba 8, callback telpa į 64 baitus", async () => {
  const { materialKeyboard } = await import("../../src/lib/telegram/reports");
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const lines = Array.from({ length: 12 }, (_, i) => ({ id: id(i), name: "Labai ilgas medžiagos pavadinimas ".repeat(4), quantity: 1, unit: "vnt.", project: "A", requester: null, createdAt: `2026-12-0${(i % 8) + 1}T08:00:00Z`, comment: null }));
  const kb = materialKeyboard([...lines, { ...lines[0], id: undefined }]);
  assert.equal(kb.inline_keyboard.length, 8);
  for (const [b] of kb.inline_keyboard) {
    assert.ok(Buffer.byteLength(b.callback_data) <= 64);
    assert.ok(b.text.length <= 60);
    assert.match(b.callback_data, /^mp:[0-9a-f-]{36}$/);
  }
  assert.deepEqual(materialKeyboard([]).inline_keyboard, []);
});
