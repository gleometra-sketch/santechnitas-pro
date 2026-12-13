const API = "https://api.telegram.org";

export type SendResult = { ok: true } | { ok: false; blocked: boolean; error: string };

/**
 * Siunčia žinutę per Telegram Bot API. Niekada nemeta klaidos: grąžina rezultatą.
 * `blocked` = vartotojas sustabdė botą arba ištrynė pokalbį, tokį prijungimą verta pašalinti.
 */
export type InlineButton = { text: string; callback_data: string } | { text: string; url: string };
export type InlineKeyboard = { inline_keyboard: InlineButton[][] };

export async function sendMessage(chatId: number, html: string, markup?: InlineKeyboard): Promise<SendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, blocked: false, error: "TELEGRAM_BOT_TOKEN nenustatytas" };
  try {
    const res = await fetch(`${API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...(markup ? { reply_markup: markup } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => ({}))) as { description?: string };
    const blocked = res.status === 403 || (res.status === 400 && /chat not found/i.test(body.description ?? ""));
    return { ok: false, blocked, error: `Telegram ${res.status}: ${body.description ?? "klaida"}` };
  } catch (e) {
    return { ok: false, blocked: false, error: e instanceof Error ? e.message : "tinklo klaida" };
  }
}

/** Greitas atsakymas į mygtuko paspaudimą (nuima „kraunasi“ ir parodo trumpą pranešimą). */
export async function answerCallbackQuery(id: string, text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  await fetch(`${API}/bot${token}/answerCallbackQuery`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ callback_query_id: id, text: text.slice(0, 190) }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => undefined);
}

/** Pakeičia žinutės mygtukus (tuščias sąrašas juos pašalina). */
export async function editReplyMarkup(chatId: number, messageId: number, markup: InlineKeyboard): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  await fetch(`${API}/bot${token}/editMessageReplyMarkup`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId, reply_markup: markup }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => undefined);
}

/** Pakeičia esamos žinutės tekstą ir mygtukus (nesėkmė, pvz. „message is not modified“, ignoruojama). */
export async function editMessage(chatId: number, messageId: number, html: string, markup?: InlineKeyboard): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  await fetch(`${API}/bot${token}/editMessageText`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...(markup ? { reply_markup: markup } : {}) }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => undefined);
}
