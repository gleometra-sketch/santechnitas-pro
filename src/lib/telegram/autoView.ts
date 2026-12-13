/** /auto ekranų tekstas ir mygtukai. Grynos funkcijos. */
import { REPAIR_CATEGORIES, categoryLabel, carStatuses, fmtEur, type CarRow, type RepairRow, type StatusLevel } from "@/lib/cars/logic";
import { esc, clip } from "./core";
import { DATE_FIELDS } from "./autoParse";
import type { InlineKeyboard } from "./api";
import { MAX_MESSAGE } from "./reports";

const ICON: Record<StatusLevel, string> = { expired: "🔴", warn: "🟠", ok: "🟢", none: "⚪" };
const rank: Record<StatusLevel, number> = { expired: 3, warn: 2, none: 0, ok: 1 };
const fmtKm = (n: number) => n.toLocaleString("lt-LT");

/** Blogiausia automobilio būsena; „nenurodyta“ ignoruojama, nebent nieko daugiau nėra. */
export function worstLevel(c: CarRow, today: string): StatusLevel {
  const levels = carStatuses(c, today).map((s) => s.level);
  for (const l of ["expired", "warn", "ok"] as const) if (levels.includes(l)) return l;
  return "none";
}

const btn = (text: string, data: string) => ({ text: text.slice(0, 60), callback_data: data });
export const MAX_LIST_CARS = 20;

export function carListView(cars: CarRow[], today: string): { text: string; markup?: InlineKeyboard } {
  if (cars.length === 0) return { text: "<b>🚗 Automobiliai</b>\n\nAutomobilių dar nėra. Pridėti galima programoje: Valdymas → Automobiliai." };
  const sorted = [...cars].sort((a, b) => rank[worstLevel(b, today)] - rank[worstLevel(a, today)] || a.name.localeCompare(b.name, "lt"));
  const shown = sorted.slice(0, MAX_LIST_CARS);
  const lines = shown.map((c) => `${ICON[worstLevel(c, today)]} <b>${esc(c.name)}</b> ${esc(c.plate)} – ${fmtKm(c.km)} km${c.active ? "" : " (neaktyvus)"}`);
  const text = [`<b>🚗 Automobiliai (${cars.length})</b>`, "", ...lines, cars.length > shown.length ? `… ir dar ${cars.length - shown.length}` : "", "", "Pasirinkite automobilį:"].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  return { text, markup: { inline_keyboard: shown.map((c) => [btn(`${ICON[worstLevel(c, today)]} ${c.plate} ${c.name}`, `ac:${c.id}`)]) } };
}

export function carCardText(c: CarRow, today: string, repairs: RepairRow[], yearTotal: number, note?: string): string {
  const out: string[] = [`<b>🚗 ${esc(c.name)}</b> · ${esc(c.plate)}${c.active ? "" : " · neaktyvus"}`];
  if (note) out.push("", note);
  out.push("");
  for (const s of carStatuses(c, today)) out.push(`${ICON[s.level]} <b>${esc(s.label)}:</b> ${esc(s.value)} – ${esc(s.detail)}${s.meta ? ` (${esc(s.meta)})` : ""}`);
  out.push("", `<b>💶 Šių metų išlaidos:</b> ${fmtEur(yearTotal)}`);
  if (repairs.length) {
    out.push("", "<b>Paskutiniai įrašai</b>");
    for (const r of repairs.slice(0, 3)) out.push(`• ${esc(r.date)} ${esc(r.title)}: ${fmtEur(r.cost)}`);
  }
  return clip(out.join("\n"), MAX_MESSAGE);
}

export function carKeyboard(id: string, undoRow?: { text: string; callback_data: string }[]): InlineKeyboard {
  const rows = [
    [btn("🛣 Rida", `ak:${id}`), btn("🔧 Remontas / išlaida", `ar:${id}`)],
    [btn("🛢 Tepalai pakeisti", `ao:${id}`), btn("📅 Terminai", `ad:${id}`)],
    [btn("📜 Istorija", `ah:${id}`), btn("⬅️ Sąrašas", "al")],
  ];
  return { inline_keyboard: undoRow ? [undoRow, ...rows] : rows };
}

export function categoryKeyboard(id: string): InlineKeyboard {
  const rows: { text: string; callback_data: string }[][] = [];
  REPAIR_CATEGORIES.forEach((c, i) => {
    if (i % 2 === 0) rows.push([]);
    rows[rows.length - 1].push(btn(c.label.replace(/ \(.*\)$/, ""), `rc:${id}:${i}`));
  });
  rows.push([btn("✖️ Atšaukti", `ac:${id}`)]);
  return { inline_keyboard: rows };
}

export function dateMenuKeyboard(id: string): InlineKeyboard {
  return { inline_keyboard: [...DATE_FIELDS.map((f) => [btn(`📅 ${f.label}`, `df:${id}:${f.code}`)]), [btn("⬅️ Atgal", `ac:${id}`)]] };
}

export function dateActionKeyboard(id: string, code: string): InlineKeyboard {
  return {
    inline_keyboard: [
      [btn("+6 mėn.", `dp:${id}:${code}:6`), btn("+1 metai", `dp:${id}:${code}:12`), btn("+2 metai", `dp:${id}:${code}:24`)],
      [btn("✍️ Įvesti datą", `dq:${id}:${code}`)],
      [btn("⬅️ Atgal", `ad:${id}`)],
    ],
  };
}

export function historyText(c: CarRow, repairs: RepairRow[]): string {
  if (repairs.length === 0) return `<b>📜 ${esc(c.name)} ${esc(c.plate)}</b>\n\nĮrašų dar nėra.`;
  const lines = repairs.slice(0, 12).map((r) => `• ${esc(r.date)} · ${esc(categoryLabel(r.category))}${r.km ? ` · ${fmtKm(r.km)} km` : ""}\n   ${esc(r.title)}: <b>${fmtEur(r.cost)}</b>`);
  return clip([`<b>📜 ${esc(c.name)} ${esc(c.plate)}</b> (paskutiniai ${lines.length})`, "", ...lines].join("\n"), MAX_MESSAGE);
}
