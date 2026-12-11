/**
 * Direktoriaus komandų (/siandien, /samatos, /sutartys, /medziagos, /islaidos) žinučių formavimas.
 * Grynos funkcijos be Supabase ir tinklo: gauna paruoštus duomenis, grąžina Telegram HTML tekstą.
 */
import { REPAIR_CATEGORIES, categoryLabel, fmtEur } from "@/lib/cars/logic";
import { addDays } from "@/lib/dates";
import { esc, formatMinutes } from "./core";

export const MAX_MESSAGE = 3800; // Telegram riba 4096; paliekame atsargą

const DAY_MS = 86_400_000;
const daysAgo = (iso: string, now: Date) => Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS));
const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 9 && (m100 < 11 || m100 > 19) ? few : many;
};
export const daysText = (n: number) => (n === 0 ? "šiandien" : `prieš ${n} ${plural(n, "dieną", "dienas", "dienų")}`);
const lt = (iso: string) => new Intl.DateTimeFormat("lt-LT", { timeZone: "Europe/Vilnius", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** Sutrumpina sąrašą ir praneša, kiek eilučių nerodoma. */
function limitLines(lines: string[], max: number): string[] {
  if (lines.length <= max) return lines;
  return [...lines.slice(0, max), `… ir dar ${lines.length - max}`];
}
/** Riboja žinutę iki Telegram ilgio, karpydama tik eilučių riboje, kad nenukirstų HTML žymos. */
export function finish(html: string): string {
  if (html.length <= MAX_MESSAGE) return html.trim();
  const cut = html.slice(0, MAX_MESSAGE);
  return `${cut.slice(0, Math.max(cut.lastIndexOf("\n"), 0)).trimEnd()}\n…`;
}

/* ------------------------------------------------------------------ /siandien */

export type TodayData = {
  working: { name: string; since: string; project: string | null; onBreak: boolean }[];
  tasks: { title: string; status: "planned" | "in_progress" | "done"; assignee: string | null; project: string | null }[];
  carAlerts: { car: string; texts: string[]; expired: boolean }[];
  openMaterialItems: number;
  waitingDocs: { estimates: number; contracts: number };
  activeWorkers: number;
};

export function formatToday(d: TodayData, now: Date, dateLabel: string): string {
  const out: string[] = [`<b>📅 Šiandien, ${esc(dateLabel)}</b>`, ""];

  out.push(`<b>👷 Dirba dabar (${d.working.length}${d.activeWorkers ? ` iš ${d.activeWorkers}` : ""})</b>`);
  if (d.working.length === 0) out.push("Šiuo metu niekas nedirba.");
  else
    out.push(
      ...limitLines(
        d.working.map((w) => {
          const mins = (now.getTime() - new Date(w.since).getTime()) / 60000;
          return `• ${esc(w.name)}${w.project ? ` – ${esc(w.project)}` : ""} (nuo ${lt(w.since)}, ${formatMinutes(mins)})${w.onBreak ? " ☕ pertrauka" : ""}`;
        }),
        12,
      ),
    );

  const open = d.tasks.filter((t) => t.status !== "done");
  const done = d.tasks.length - open.length;
  out.push("", `<b>🛠 Darbai šiandien (${d.tasks.length}${done ? `, atlikta ${done}` : ""})</b>`);
  if (d.tasks.length === 0) out.push("Šiandienai darbų neplanuota.");
  else
    out.push(
      ...limitLines(
        open.map((t) => `• ${esc(t.title)}${t.project ? ` – ${esc(t.project)}` : ""}${t.assignee ? ` (${esc(t.assignee)})` : ""}${t.status === "in_progress" ? " ▶️" : ""}`),
        10,
      ),
    );
  if (open.length === 0 && d.tasks.length > 0) out.push("Visi šiandienos darbai atlikti ✅");

  const pending = d.waitingDocs.estimates + d.waitingDocs.contracts;
  out.push("", "<b>⏳ Laukia sprendimo</b>");
  out.push(`• Sąmatos laukia kliento: ${d.waitingDocs.estimates}`, `• Sutartys laukia parašo: ${d.waitingDocs.contracts}`, `• Neįsigytos medžiagos: ${d.openMaterialItems}`);
  if (pending + d.openMaterialItems === 0) out.push("Nieko nelaukia ✅");

  if (d.carAlerts.length) {
    out.push("", "<b>🚗 Automobiliai: dėmesio</b>");
    out.push(...limitLines(d.carAlerts.map((c) => `${c.expired ? "🔴" : "🟠"} ${esc(c.car)}: ${c.texts.map(esc).join("; ")}`), 8));
  }
  out.push("", "/sutartys · /samatos · /medziagos · /islaidos");
  return finish(out.join("\n"));
}

/* ------------------------------------------------------------------ /samatos, /sutartys */

export type DocRow = {
  number: string;
  title: string;
  status: "draft" | "sent" | "approved" | "declined" | "cancelled";
  client: string;
  total: number;
  sentAt: string | null;
  respondedAt: string | null;
  validUntil: string | null;
};

const docLine = (r: DocRow, extra: string) => `• <b>${esc(r.number || "be nr.")}</b> ${esc(r.client)} – ${fmtEur(r.total)}${extra ? ` · ${extra}` : ""}`;

/** Sąmatų ar sutarčių apžvalga: laukiančios, neseniai atsakytos, galiojimas baigiasi, juodraščiai. */
export function formatDocuments(kind: "estimate" | "contract", rows: DocRow[], today: string, now: Date): string {
  const isEst = kind === "estimate";
  const title = isEst ? "📄 Sąmatos" : "📝 Sutartys";
  const sent = rows.filter((r) => r.status === "sent").sort((a, b) => (a.sentAt ?? "").localeCompare(b.sentAt ?? ""));
  const recentFrom = addDays(today, -30);
  const approved = rows.filter((r) => r.status === "approved" && r.respondedAt && r.respondedAt.slice(0, 10) >= recentFrom);
  const declined = rows.filter((r) => r.status === "declined" && r.respondedAt && r.respondedAt.slice(0, 10) >= recentFrom);
  const drafts = rows.filter((r) => r.status === "draft");
  const soon = addDays(today, 7);

  const out: string[] = [`<b>${title}</b>`, ""];
  out.push(`<b>${isEst ? "⏳ Laukia kliento atsakymo" : "⏳ Laukia kliento parašo"} (${sent.length})</b>`);
  if (sent.length === 0) out.push(isEst ? "Nėra išsiųstų sąmatų be atsakymo." : "Nėra sutarčių be parašo.");
  else
    out.push(
      ...limitLines(
        sent.map((r) => {
          const parts: string[] = [];
          if (r.sentAt) parts.push(`išsiųsta ${daysText(daysAgo(r.sentAt, now))}`);
          if (r.validUntil && r.validUntil < today) parts.push("⚠️ galiojimas pasibaigė");
          else if (r.validUntil && r.validUntil <= soon) parts.push(`galioja iki ${r.validUntil}`);
          return docLine(r, parts.join(", "));
        }),
        10,
      ),
    );

  const sumOf = (a: DocRow[]) => a.reduce((s, r) => s + Math.round(r.total * 100), 0) / 100;
  out.push("", `<b>✅ ${isEst ? "Patvirtintos" : "Pasirašytos"} per 30 d. (${approved.length}${approved.length ? `, ${fmtEur(sumOf(approved))}` : ""})</b>`);
  if (approved.length === 0) out.push("Nėra.");
  else out.push(...limitLines(approved.sort((a, b) => (b.respondedAt ?? "").localeCompare(a.respondedAt ?? "")).map((r) => docLine(r, r.respondedAt ? daysText(daysAgo(r.respondedAt, now)) : "")), 6));

  if (declined.length) {
    out.push("", `<b>❌ Atmestos per 30 d. (${declined.length})</b>`);
    out.push(...limitLines(declined.map((r) => docLine(r, r.respondedAt ? daysText(daysAgo(r.respondedAt, now)) : "")), 5));
  }
  if (drafts.length) out.push("", `📋 Juodraščių: ${drafts.length}`);
  out.push("", isEst ? "/sutartys · /siandien" : "/samatos · /siandien");
  return finish(out.join("\n"));
}

/* ------------------------------------------------------------------ /medziagos */

export type MaterialLine = { id?: string; name: string; quantity: number; unit: string; project: string | null; requester: string | null; createdAt: string; comment: string | null };

const qty = (n: number) => String(Number(n.toFixed(2))).replace(".", ",");

const MAX_MATERIAL_LINES = 30;
export const MATERIAL_BUTTONS = 8;

/** Eilutės tokia tvarka, kokia rodomos žinutėje: objektai pagal kiekį, viduje seniausios pirmos. */
export function orderMaterials(lines: MaterialLine[]): { project: string; items: MaterialLine[] }[] {
  const groups = new Map<string, MaterialLine[]>();
  for (const l of lines) {
    const k = l.project ?? "Be objekto";
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  let left = MAX_MATERIAL_LINES;
  const out: { project: string; items: MaterialLine[] }[] = [];
  for (const [project, items] of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
    if (left <= 0) break;
    const sorted = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, left);
    left -= sorted.length;
    out.push({ project, items: sorted });
  }
  return out;
}

export function formatMaterials(lines: MaterialLine[], now: Date): string {
  if (lines.length === 0) return "<b>🧱 Medžiagos</b>\n\nNeįsigytų medžiagų nėra ✅";
  const out: string[] = [`<b>🧱 Reikia nupirkti (${lines.length})</b>`];
  let shown = 0;
  for (const g of orderMaterials(lines)) {
    out.push("", `<b>${esc(g.project)}</b>`);
    for (const it of g.items) {
      const age = daysAgo(it.createdAt, now);
      out.push(`• ${qty(it.quantity)} ${esc(it.unit)} ${esc(it.name)}${it.requester ? ` (${esc(it.requester)}${age > 0 ? `, ${age} d.` : ""})` : age > 0 ? ` (${age} d.)` : ""}`);
      shown++;
    }
  }
  if (lines.length > shown) out.push("", `… ir dar ${lines.length - shown}. Visą sąrašą žiūrėkite programoje: Medžiagos.`);
  out.push("", "Mygtukai apačioje pažymi medžiagą nupirkta.");
  return finish(out.join("\n"));
}

/** Mygtukai „✅ nupirkta“ pirmoms eilutėms (callback_data: mp:<uuid>, telpa į Telegram 64 baitų ribą). */
export function materialKeyboard(lines: MaterialLine[]): { inline_keyboard: { text: string; callback_data: string }[][] } {
  const first = orderMaterials(lines).flatMap((g) => g.items).filter((i) => i.id).slice(0, MATERIAL_BUTTONS);
  return { inline_keyboard: first.map((i) => [{ text: `✅ ${qty(i.quantity)} ${i.unit} ${i.name}`.slice(0, 60), callback_data: `mp:${i.id}` }]) };
}

/* ------------------------------------------------------------------ /islaidos */

export type ExpenseRow = { carId: string; category: string; date: string; title: string; cost: number };

const sumCents = (a: ExpenseRow[]) => a.reduce((s, r) => s + Math.round(r.cost * 100), 0) / 100;

/** Automobilių išlaidos (remontai, kasko, draudimas…) pasirinktam mėnesiui (YYYY-MM) ir tų metų suma. */
export function formatExpenses(rows: ExpenseRow[], cars: Map<string, string>, ym: string): string {
  const year = ym.slice(0, 4);
  const inYear = rows.filter((r) => r.date.startsWith(year));
  const inMonth = inYear.filter((r) => r.date.startsWith(ym));
  const out: string[] = [`<b>💶 Automobilių išlaidos</b>`, "", `<b>${esc(ym)}:</b> ${fmtEur(sumCents(inMonth))} (${inMonth.length} įr.)`, `<b>${esc(year)} m.:</b> ${fmtEur(sumCents(inYear))} (${inYear.length} įr.)`];

  if (inMonth.length) {
    const byCat = new Map<string, number>();
    for (const r of inMonth) byCat.set(r.category, (byCat.get(r.category) ?? 0) + Math.round(r.cost * 100));
    out.push("", "<b>Pagal kategoriją (šį mėnesį)</b>");
    out.push(...[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => `• ${esc(categoryLabel(c))}: ${fmtEur(v / 100)}`));
  }
  if (inYear.length) {
    const byCar = new Map<string, number>();
    for (const r of inYear) byCar.set(r.carId, (byCar.get(r.carId) ?? 0) + Math.round(r.cost * 100));
    out.push("", "<b>Pagal automobilį (metai)</b>");
    out.push(...limitLines([...byCar.entries()].sort((a, b) => b[1] - a[1]).map(([id, v]) => `• ${esc(cars.get(id) ?? "Automobilis")}: ${fmtEur(v / 100)}`), 8));
    const last = [...inYear].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    out.push("", "<b>Paskutiniai įrašai</b>");
    out.push(...last.map((r) => `• ${esc(r.date)} ${esc(cars.get(r.carId) ?? "")} – ${esc(r.title)}: ${fmtEur(r.cost)}`));
  } else out.push("", "Šiais metais išlaidų dar nėra. Įrašyti galima programoje: Valdymas → Automobiliai.");
  out.push("", "Kitas mėnuo: /islaidos 2026-11");
  return finish(out.join("\n"));
}

export const EXPENSE_CATEGORY_IDS = REPAIR_CATEGORIES.map((c) => c.id);
