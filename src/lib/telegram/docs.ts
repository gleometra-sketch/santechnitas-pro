/**
 * Sąmatos ir sutartys per Telegram: /samata, /sutartis, kortelės, siuntimas klientui (nuoroda, SMS, WhatsApp), atšaukimas.
 * Siuntimas ir atšaukimas vyksta per tg_send_document / tg_cancel_document (migracija 0030), todėl galioja
 * tos pačios taisyklės kaip programoje (administratoriaus teisė, įmonės prieiga, dokumento būsena, eilutės).
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { shareLinks, type DocKind } from "@/lib/documents/logic";
import { siteUrl } from "@/lib/site";
import { answerCallbackQuery, editMessage, sendMessage } from "./api";
import { adminScopes, type CallbackQuery, type Scope } from "./commands";
import { cancelConfirm, docCardKeyboard, docCardText, docListView, type DocFull, type DocLinks } from "./docsView";
import { normPhone, smsRedirectUrl } from "./sms";

type Db = ReturnType<typeof createAdminClient>;
export const DOC_COMMANDS: readonly string[] = ["samata", "sutartis"];
export const DOC_CALLBACK = /^q[lcsxyk]:/;
const NO_RIGHTS = "Šios komandos prieinamos tik įmonės savininkui ar administratoriui. Prijunkite Telegram programoje: <b>Valdymas → Telegram</b>.";
const COLS = "id, company_id, kind, number, title, status, client_name, client_phone, total_gross, sent_at, responded_at, valid_until, created_at, public_token";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = Record<string, unknown> & { company_id: string };
const toDoc = (r: Row): DocFull => ({
  id: String(r.id), kind: r.kind as DocKind, number: String(r.number ?? ""), title: String(r.title ?? ""), status: r.status as DocFull["status"],
  client: String(r.client_name ?? ""), phone: (r.client_phone as string | null) ?? null, total: Number(r.total_gross) || 0,
  sentAt: (r.sent_at as string | null) ?? null, respondedAt: (r.responded_at as string | null) ?? null, validUntil: (r.valid_until as string | null) ?? null,
  createdAt: String(r.created_at ?? ""), token: (r.public_token as string | null) ?? null,
});

async function listDocs(db: Db, scopes: Scope[], kind: DocKind): Promise<DocFull[]> {
  const { data } = await db.from("documents").select(COLS).in("company_id", scopes.map((s) => s.companyId)).eq("kind", kind).order("created_at", { ascending: false }).limit(100);
  return ((data ?? []) as Row[]).map(toDoc);
}

async function getDoc(db: Db, scopes: Scope[], id: string): Promise<{ doc: DocFull; scope: Scope } | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db.from("documents").select(COLS).eq("id", id).in("company_id", scopes.map((s) => s.companyId)).maybeSingle();
  if (!data) return null;
  const row = data as Row;
  return { doc: toDoc(row), scope: scopes.find((s) => s.companyId === row.company_id)! };
}

const urlOf = (d: DocFull) => (d.token ? `${siteUrl()}/d/${d.token}` : null);

async function linksOf(d: DocFull): Promise<DocLinks> {
  const url = urlOf(d);
  if (!url || d.status !== "sent") return {};
  const to = normPhone(d.phone);
  const text = shareLinks({ url, kind: d.kind, number: d.number, clientName: d.client, phone: to }).text;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  return {
    sms: secret ? await smsRedirectUrl(siteUrl(), secret, to, text) : undefined,
    whatsapp: `https://wa.me/${to.replace(/^\+/, "")}?text=${encodeURIComponent(text)}`,
  };
}

async function card(d: DocFull, note?: string) {
  return { text: docCardText(d, new Date(), urlOf(d), note), markup: docCardKeyboard(d, await linksOf(d)) };
}

const newToken = () => {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export async function handleDocCommand(db: Db, chatId: number, name: string): Promise<void> {
  const scopes = await adminScopes(db, chatId);
  if (scopes.length === 0) return void (await sendMessage(chatId, NO_RIGHTS));
  const kind: DocKind = name === "samata" ? "estimate" : "contract";
  const v = docListView(kind, await listDocs(db, scopes, kind), new Date());
  await sendMessage(chatId, v.text, v.markup);
}

export async function handleDocCallback(db: Db, cq: CallbackQuery): Promise<void> {
  const chatId = cq.message?.chat.id;
  const messageId = cq.message?.message_id;
  const toast = (t: string) => answerCallbackQuery(cq.id, t);
  if (!chatId || !messageId || cq.message?.chat.type !== "private") return void (await toast("Nežinomas veiksmas."));
  const scopes = await adminScopes(db, chatId);
  if (scopes.length === 0) return void (await toast("Neturite teisės."));
  const [op, a] = (cq.data ?? "").split(":");
  const edit = (t: string, m?: Parameters<typeof editMessage>[3]) => editMessage(chatId, messageId, t, m);

  if (op === "ql") {
    const kind: DocKind = a === "c" ? "contract" : "estimate";
    const v = docListView(kind, await listDocs(db, scopes, kind), new Date());
    await toast("");
    return void (await edit(v.text, v.markup));
  }
  const found = await getDoc(db, scopes, a ?? "");
  if (!found) return void (await toast("Dokumentas nerastas."));
  const { doc, scope } = found;
  const showCard = async (note?: string) => {
    const c = await card((await getDoc(db, scopes, doc.id))?.doc ?? doc, note);
    await edit(c.text, c.markup);
  };

  switch (op) {
    case "qc":
      await toast("");
      return void (await showCard());
    case "qk":
      await toast("");
      return void (await showCard());
    case "qs": {
      if (doc.status !== "draft") {
        await toast("Jau išsiųsta.");
        return void (await showCard());
      }
      const { error } = await db.rpc("tg_send_document", { p_id: doc.id, p_token: newToken(), p_user: scope.userId });
      if (error) {
        console.error("Telegram: siuntimas nepavyko:", error.message);
        return void (await toast(error.message.slice(0, 190)));
      }
      await toast("Paruošta");
      return void (await showCard("✅ Paruošta siųsti. Paspauskite SMS ar WhatsApp, arba nukopijuokite nuorodą."));
    }
    case "qx": {
      if (doc.status !== "sent") return void (await toast("Atšaukti galima tik išsiųstą dokumentą."));
      const c = cancelConfirm(doc);
      await toast("");
      return void (await edit(c.text, c.markup));
    }
    case "qy": {
      const { error } = await db.rpc("tg_cancel_document", { p_id: doc.id, p_user: scope.userId });
      if (error) return void (await toast(error.message.slice(0, 190)));
      await toast("Atšaukta");
      return void (await showCard("🚫 Dokumentas atšauktas."));
    }
  }
}
