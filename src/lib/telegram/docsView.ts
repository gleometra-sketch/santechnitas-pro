/** /samata ir /sutartis ekranų tekstas ir mygtukai. Grynos funkcijos. */
import { KIND_ACC, KIND_LABEL, type DocKind } from "@/lib/documents/logic";
import { fmtEur } from "@/lib/cars/logic";
import { clip, esc } from "./core";
import type { InlineButton, InlineKeyboard } from "./api";

export type DocFull = {
  id: string;
  kind: DocKind;
  number: string;
  title: string;
  status: "draft" | "sent" | "approved" | "declined" | "cancelled";
  client: string;
  phone: string | null;
  total: number;
  sentAt: string | null;
  respondedAt: string | null;
  validUntil: string | null;
  createdAt: string;
  token: string | null;
};

export const STATUS_ICON: Record<DocFull["status"], string> = { draft: "📝", sent: "⏳", approved: "✅", declined: "❌", cancelled: "🚫" };
export const STATUS_TEXT: Record<DocFull["status"], string> = { draft: "juodraštis", sent: "laukia kliento", approved: "patvirtinta", declined: "atmesta", cancelled: "atšaukta" };
const DAY_MS = 86_400_000;
const daysSince = (iso: string, now: Date) => Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS));
const label = (d: DocFull) => d.number || "be nr.";
export const MAX_DOC_LIST = 10;

/** Išsiųsti (laukia) pirmi, tada juodraščiai, tada naujausi kiti. */
export function orderDocs(rows: DocFull[]): DocFull[] {
  const rank = { sent: 0, draft: 1, approved: 2, declined: 2, cancelled: 3 } as const;
  return [...rows].sort((a, b) => rank[a.status] - rank[b.status] || b.createdAt.localeCompare(a.createdAt));
}

export function docListView(kind: DocKind, rows: DocFull[], now: Date): { text: string; markup?: InlineKeyboard } {
  const title = kind === "estimate" ? "📄 Sąmatos" : "📝 Sutartys";
  if (rows.length === 0) return { text: `<b>${title}</b>\n\nDar nėra. Sukurti galima programoje: Valdymas → Dokumentai.` };
  const shown = orderDocs(rows).slice(0, MAX_DOC_LIST);
  const lines = shown.map((d) => {
    const wait = d.status === "sent" && d.sentAt ? `, ${daysSince(d.sentAt, now)} d.` : "";
    return `${STATUS_ICON[d.status]} <b>${esc(label(d))}</b> ${esc(d.client)} – ${fmtEur(d.total)} (${STATUS_TEXT[d.status]}${wait})`;
  });
  const more = rows.length > shown.length ? `\n… ir dar ${rows.length - shown.length} (programoje)` : "";
  return {
    text: clip(`<b>${title} (${rows.length})</b>\n\n${lines.join("\n")}${more}\n\nPasirinkite dokumentą:`, 3800),
    markup: { inline_keyboard: shown.map((d) => [{ text: `${STATUS_ICON[d.status]} ${label(d)} ${d.client}`.slice(0, 60), callback_data: `qc:${d.id}` }]) },
  };
}

export function docCardText(d: DocFull, now: Date, url: string | null, note?: string): string {
  const out: string[] = [`<b>${STATUS_ICON[d.status]} ${KIND_LABEL[d.kind]} ${esc(label(d))}</b>`];
  if (note) out.push("", note);
  out.push("", `<b>Klientas:</b> ${esc(d.client)}${d.phone ? ` · ${esc(d.phone)}` : ""}`, `<b>Darbas:</b> ${esc(d.title)}`, `<b>Suma (su PVM):</b> ${fmtEur(d.total)}`, `<b>Būsena:</b> ${STATUS_TEXT[d.status]}`);
  if (d.sentAt) out.push(`<b>Išsiųsta:</b> ${d.sentAt.slice(0, 10)}${d.status === "sent" ? ` (prieš ${daysSince(d.sentAt, now)} d.)` : ""}`);
  if (d.respondedAt) out.push(`<b>Atsakyta:</b> ${d.respondedAt.slice(0, 10)}`);
  if (d.validUntil) out.push(`<b>Galioja iki:</b> ${d.validUntil}`);
  if (url) out.push("", `🔗 <code>${esc(url)}</code>`);
  if (d.status === "draft") out.push("", "Prieš siunčiant galite pataisyti programoje.");
  return clip(out.join("\n"), 3800);
}

const cb = (text: string, data: string): InlineButton => ({ text, callback_data: data });

export type DocLinks = { sms?: string; whatsapp?: string };

export function docCardKeyboard(d: DocFull, links: DocLinks): InlineKeyboard {
  const rows: InlineButton[][] = [];
  if (d.status === "draft") rows.push([cb(`📤 Išsiųsti ${KIND_ACC[d.kind]}`, `qs:${d.id}`)]);
  if (d.status === "sent") {
    const contact: InlineButton[] = [];
    if (links.sms) contact.push({ text: "📱 SMS klientui", url: links.sms });
    if (links.whatsapp) contact.push({ text: "💬 WhatsApp", url: links.whatsapp });
    if (contact.length) rows.push(contact);
  }
  if (d.status === "sent" || d.status === "approved" || d.status === "declined") rows.push([cb("🔗 Rodyti nuorodą", `qk:${d.id}`)]);
  if (d.status === "sent") rows.push([cb("❌ Atšaukti", `qx:${d.id}`)]);
  rows.push([cb("⬅️ Sąrašas", `ql:${d.kind === "estimate" ? "e" : "c"}`)]);
  return { inline_keyboard: rows };
}

export function cancelConfirm(d: DocFull): { text: string; markup: InlineKeyboard } {
  return {
    text: `Atšaukti ${KIND_ACC[d.kind]} <b>${esc(label(d))}</b> (${esc(d.client)})?\nKlientas nebegalės jos patvirtinti.`,
    markup: { inline_keyboard: [[cb("✅ Taip, atšaukti", `qy:${d.id}`), cb("⬅️ Ne", `qc:${d.id}`)]] },
  };
}
