import { normalizeCode } from "./discount";

const KEY = "dr-promo";
const TTL_MS = 30 * 24 * 3600 * 1000; // kodas prisimenamas 30 dienų
/** Nuorodos parametrai, kuriais galima perduoti kodą: https://svetainė/?kodas=LAUKAS20 */
export const PROMO_PARAMS = ["kodas", "code", "promo", "nuolaida"] as const;

export function promoFromSearch(search: string): string | null {
  const p = new URLSearchParams(search);
  for (const k of PROMO_PARAMS) {
    const c = normalizeCode(p.get(k));
    if (c) return c;
  }
  return null;
}

export function savePromo(code: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    /* privatus režimas: kodą tiesiog įvesite rankiniu būdu */
  }
}

export function readPromo(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { code?: unknown; at?: unknown };
    if (typeof v.at !== "number" || Date.now() - v.at > TTL_MS) return clearPromo(), null;
    return normalizeCode(v.code);
  } catch {
    return null;
  }
}

export function clearPromo(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nieko */
  }
}
