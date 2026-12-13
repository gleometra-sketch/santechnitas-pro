import { isLocalUrl } from "@/lib/documents/logic";

/** Pagrindinis svetainės adresas: nuorodos klientams ir Telegram žinutėse visada rodo čia. */
export const CANONICAL_URL = "https://www.darboritmas.lt";

/**
 * Viešas svetainės adresas be `/` gale. Eilė: SITE_URL (vykdymo laiko kintamasis, wrangler.jsonc),
 * NEXT_PUBLIC_APP_URL (įrašomas build metu), kitaip CANONICAL_URL. Vietiniai adresai (localhost) ir
 * netinkamos reikšmės praleidžiami, todėl klientui niekada neišsiunčiama nuoroda į kompiuterį.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  for (const raw of [env.SITE_URL, env.NEXT_PUBLIC_APP_URL]) {
    const v = (raw ?? "").trim().replace(/\/+$/, "");
    if (!v || isLocalUrl(v)) continue;
    try {
      const u = new URL(v);
      if (u.protocol === "https:" || u.protocol === "http:") return u.origin;
    } catch {
      /* netinkamas adresas – bandome kitą */
    }
  }
  return CANONICAL_URL;
}
