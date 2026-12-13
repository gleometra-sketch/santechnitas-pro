/** Automobilių komandų ir dialogų įvesties analizė. Grynos funkcijos, be DB ir tinklo. */
import { dayKey, isValidDayKey, parseKey } from "@/lib/dates";

/** Numeris palyginimui: be tarpų ir skyrybos, didžiosiomis. "abc 123" = "ABC123". */
export const normPlate = (s: string) => s.toUpperCase().replace(/[^0-9A-ZĄČĘĖĮŠŲŪŽ]/g, "");

/** "154300", "154 300", "154.300 km" -> 154300. Kitaip null. */
export function parseKmInput(text: string): number | null {
  const m = /^\s*(\d[\d\s.,]*)\s*(?:km)?\s*$/i.exec(text);
  if (!m) return null;
  const n = Number(m[1].replace(/\D/g, ""));
  return Number.isSafeInteger(n) && n > 0 && n <= 5_000_000 ? n : null;
}

/** "2027-05-14", "2027.05.14", "2027/5/4" -> "2027-05-14". */
export function parseDateInput(text: string): string | null {
  const m = /^\s*(\d{4})[-./\s](\d{1,2})[-./\s](\d{1,2})\s*$/.exec(text);
  if (!m) return null;
  const k = dayKey(Number(m[1]), Number(m[2]), Number(m[3]));
  return isValidDayKey(k) ? k : null;
}

export type RepairInput = { cost: number; title: string };

/** "85 Stabdžių kaladėlės", "120,50 € padangų montavimas" -> { cost, title }. */
export function parseRepairInput(text: string): RepairInput | string {
  const m = /^\s*(\d+(?:[.,]\d{1,2})?)\s*(?:€|eur\w*)?\s+([\s\S]+)$/i.exec(text);
  if (!m) return "Parašykite kainą ir aprašą, pvz.: 85 Stabdžių kaladėlės";
  const cost = Number(m[1].replace(",", "."));
  const title = m[2].trim().replace(/\s+/g, " ");
  if (!Number.isFinite(cost) || cost > 1_000_000) return "Kaina per didelė arba neteisinga.";
  if (title.length > 200) return "Aprašymas per ilgas (iki 200 simbolių).";
  return { cost: Math.round(cost * 100) / 100, title };
}

/** Prideda mėnesius prie datos; mėnesio dienos nepersistumia (2026-01-31 + 1 = 2026-02-28). */
export function addMonthsKey(k: string, n: number): string {
  const [y, m, d] = parseKey(k);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return dayKey(ny, nm, Math.min(d, last));
}

/**
 * Atskiria numerį nuo likusio teksto: "ABC 123 85 Stabdžiai" -> { plate: "ABC 123", rest: "85 Stabdžiai" }.
 * Numeris gali būti iš 1–3 žodžių, todėl bandome trumpiausią atitikimą su žinomais numeriais.
 */
export function splitPlate(arg: string, plates: string[]): { plate: string; rest: string } | null {
  const tokens = arg.trim().split(/\s+/).filter(Boolean);
  const known = new Set(plates.map(normPlate));
  for (let k = 1; k <= Math.min(3, tokens.length); k++) {
    const cand = tokens.slice(0, k).join(" ");
    if (known.has(normPlate(cand))) return { plate: cand, rest: tokens.slice(k).join(" ") };
  }
  return null;
}

/** Terminų laukai: trumpas kodas callback_data viduje -> stulpelis. */
export const DATE_FIELDS = [
  { code: "i", col: "inspection_until", label: "Techninė apžiūra" },
  { code: "t", col: "road_tax_until", label: "Kelių mokestis" },
  { code: "s", col: "insurance_until", label: "Draudimas" },
  { code: "k", col: "kasko_until", label: "Kasko" },
] as const;
export type DateField = (typeof DATE_FIELDS)[number];
export const dateField = (code: string): DateField | undefined => DATE_FIELDS.find((f) => f.code === code);
