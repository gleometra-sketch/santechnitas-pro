/**
 * Paddle nuolaidų kodai (gryna logika be priklausomybių). Kodus kuriate Paddle (Catalog → Discounts), čia jie tik tikrinami
 * prieš apmokėjimą ir perduodami į transakciją. Paddle visada pats galutinai patikrina kodą (limitus, galiojimą, tinkamas kainas).
 */
import type { PlanId } from "@/lib/plans";

export type DiscountType = "percentage" | "flat" | "flat_per_seat";

export type PaddleDiscount = {
  id: string;
  code: string;
  type: DiscountType;
  /** percentage: procentai (10 = 10 %); flat ir flat_per_seat: centai. */
  amount: number;
  currency: string | null;
  recur: boolean;
  maxIntervals: number | null;
  expiresAt: string | null;
  usageLimit: number | null;
  timesUsed: number | null;
  enabledForCheckout: boolean;
  status: string;
  /** Kainų (pri_...) ID, kuriems kodas galioja; tuščias = visoms. */
  restrictTo: string[];
};

/** Kodas: tik raidės ir skaičiai (iki 32), nepaisoma didžiųjų raidžių ir tarpų. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const c = input.replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9]{1,32}$/.test(c) ? c : null;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Paddle atsakymo objektas → mūsų tipas. Netinkama struktūra = null. */
export function parseDiscount(raw: unknown): PaddleDiscount | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const type = o.type;
  if (typeof o.id !== "string" || typeof o.code !== "string") return null;
  if (type !== "percentage" && type !== "flat" && type !== "flat_per_seat") return null;
  const amount = num(o.amount);
  if (amount === null || amount < 0) return null;
  const restrict = Array.isArray(o.restrict_to) ? o.restrict_to.filter((x): x is string => typeof x === "string") : [];
  return {
    id: o.id,
    code: o.code,
    type,
    amount,
    currency: typeof o.currency_code === "string" ? o.currency_code.toUpperCase() : null,
    recur: o.recur === true,
    maxIntervals: num(o.maximum_recurring_intervals),
    expiresAt: typeof o.expires_at === "string" ? o.expires_at : null,
    usageLimit: num(o.usage_limit),
    timesUsed: num(o.times_used),
    enabledForCheckout: o.enabled_for_checkout !== false,
    status: typeof o.status === "string" ? o.status : "active",
    restrictTo: restrict,
  };
}

/** Kodėl kodo negalima naudoti (lietuviškai) arba null, jei galima. */
export function discountProblem(d: PaddleDiscount, priceId: string, now: Date = new Date()): string | null {
  if (d.status !== "active" || !d.enabledForCheckout) return "Tokio nuolaidos kodo nėra arba jis nebegalioja.";
  if (d.expiresAt && new Date(d.expiresAt).getTime() < now.getTime()) return "Šio kodo galiojimas pasibaigė.";
  if (d.usageLimit !== null && d.timesUsed !== null && d.timesUsed >= d.usageLimit) return "Šio kodo panaudojimo limitas pasiektas.";
  if (d.restrictTo.length > 0 && !d.restrictTo.includes(priceId)) return "Šis kodas netinka pasirinktam planui ar laikotarpiui.";
  if ((d.type === "flat" || d.type === "flat_per_seat") && d.currency !== "EUR") return "Šis kodas netinka eurų apmokėjimui.";
  return null;
}

const eur = (n: number) => new Intl.NumberFormat("lt-LT", { style: "currency", currency: "EUR" }).format(n);

export function discountLabel(d: PaddleDiscount): string {
  if (d.type === "percentage") return `−${String(d.amount).replace(".", ",")} %`;
  if (d.type === "flat") return `−${eur(d.amount / 100)}`;
  return `−${eur(d.amount / 100)} už kiekvieną darbuotoją`;
}

/** Kiek mokėjimų taikoma nuolaida. */
export function discountDuration(d: PaddleDiscount): string {
  if (!d.recur) return "taikoma pirmam apmokėjimui";
  if (d.maxIntervals === null) return "taikoma visiems apmokėjimams";
  return d.maxIntervals === 1 ? "taikoma pirmam apmokėjimui" : `taikoma pirmiems ${d.maxIntervals} apmokėjimams`;
}

/** Orientacinė suma su nuolaida (be PVM). Galutinę sumą apskaičiuoja Paddle. */
export function discountEstimate(d: PaddleDiscount, total: number, seats: number): number {
  let after = total;
  if (d.type === "percentage") after = total * (1 - Math.min(100, d.amount) / 100);
  else if (d.type === "flat") after = total - d.amount / 100;
  else after = total - (seats * d.amount) / 100;
  return Math.max(0, Math.round((after + Number.EPSILON) * 100) / 100);
}

export type { PlanId };
