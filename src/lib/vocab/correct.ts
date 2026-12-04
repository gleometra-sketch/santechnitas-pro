import { ALL_TERMS, fold } from "./materials";

/**
 * Atpažinto teksto taisymas pagal žodyną (materials.ts). Atsargus: taiso tik žodžius, kurie nuo žinomo
 * žodžio kamieno skiriasi viena raide (pvz. „radiaturius“ -> „radiatorius“), o linksnį (galūnę) palieka.
 */

// Dažnos klaidos: raidžių ištarimas ir santrumpos.
const ALIASES: [RegExp, string][] = [
  [/\bpe\s*ve\s*ce\b/gi, "PVC"],
  [/\bpvc\b/gi, "PVC"],
  [/\bpe\s*pe\s*(?:er|ar|r)\b/gi, "PP-R"],
  [/\bppr\b/gi, "PP-R"],
  [/\bpp-r\b/gi, "PP-R"],
  [/\bel\s*e\s*di\b/gi, "LED"],
  [/\bosb\b/gi, "OSB"],
];

const ENDING = /(iai|ius|ias|ios|ės|es|os|ys|is|as|us|ai|ia|io|ių|ų|ą|ę|į|ė|a|e|i|o|u)$/;
const stemOf = (w: string) => {
  const f = fold(w);
  const s = f.replace(ENDING, "");
  return s.length >= 5 ? s.length : 0; // grąžina kamieno ilgį (0 = per trumpas)
};

type Entry = { folded: string; original: string };
const STEMS: Entry[] = (() => {
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (const term of ALL_TERMS) {
    for (const word of term.split(/\s+/)) {
      if (/[A-Z0-9-]/.test(word.slice(1))) continue; // santrumpos (PVC, PP-R) čia netaisome
      const n = stemOf(word);
      if (!n) continue;
      const folded = fold(word).slice(0, n);
      if (seen.has(folded)) continue;
      seen.add(folded);
      const original = word.slice(0, n);
      out.push({ folded, original });
      // Priebalsių kaita linksniuojant: kaištis – kaiščiai, vamzdis – vamzdžiai.
      if (folded.endsWith("t")) out.push({ folded: folded.slice(0, -1) + "c", original: original.slice(0, -1) + "č" });
      if (folded.endsWith("d")) out.push({ folded: folded + "z", original: original + "ž" });
    }
  }
  return out;
})();

function lev1(a: string, b: string): boolean {
  // ar redagavimo atstumas ≤ 1 (pakeitimas, įterpimas ar išmetimas)
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

// Dažni verslo žodžiai, kurių niekada netaisome (net jei žodyne atsiranda panašus žodis, pvz. „plienas“ ~ „klientui“).
const PROTECTED = ["klient", "objekt", "sutart", "samat", "darbuot", "dokument", "uzsakov", "rangov", "adres", "telefon", "pastab", "saskait", "avans"];

// Pirmą raidę leidžiame taisyti tik jei tai įprasta balsų atpažinimo painiava (skardusis/duslusis ar panašūs garsai):
// „gabelis“ -> „kabelis“, bet „klientui“ -> „plientui“ – ne.
const CONFUSABLE_FIRST: [string, string][] = [["b", "p"], ["d", "t"], ["g", "k"], ["z", "s"], ["v", "f"], ["c", "s"]];
const firstOk = (a: string, b: string) => a[0] === b[0] || CONFUSABLE_FIRST.some(([x, y]) => (a[0] === x && b[0] === y) || (a[0] === y && b[0] === x));

function fixWord(word: string): string {
  const f = fold(word);
  if (f.length < 5 || /[^a-z]/.test(f)) return word;
  if (PROTECTED.some((p) => f.startsWith(p))) return word;
  // Jei jau prasideda žinomu kamienu, žodis teisingas (arba tik kitas linksnis).
  if (STEMS.some((s) => f.startsWith(s.folded))) return word;
  const hits = STEMS.filter((s) => f.length >= s.folded.length && firstOk(f, s.folded) && lev1(f.slice(0, s.folded.length), s.folded));
  if (hits.length === 0) return word;
  hits.sort((a, b) => a.folded.length - b.folded.length);
  // Keli kamienai iš to paties žodžio (vamzd / vamzdz) yra tas pats; skirtingi žodžiai – nevienareikšmiška.
  if (!hits.every((x) => x.folded.startsWith(hits[0].folded))) return word;
  const h = hits[0];
  const fixed = h.original + word.slice(h.folded.length);
  return word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase() ? fixed[0].toUpperCase() + fixed.slice(1) : fixed;
}

export function correctTranscript(text: string): string {
  let t = text;
  for (const [re, to] of ALIASES) t = t.replace(re, to);
  return t.replace(/[\p{L}]+/gu, (w) => fixWord(w));
}
