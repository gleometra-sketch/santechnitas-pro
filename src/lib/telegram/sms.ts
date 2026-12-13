/**
 * SMS mygtukas Telegram'e. Telegram URL mygtukai priima tik https, todėl mygtukas veda į mūsų puslapį /sms,
 * o šis atidaro telefono žinučių programą (sms:). Nuoroda pasirašyta (HMAC), kad niekas negalėtų
 * sukurti savo tekstu nuorodos mūsų domene.
 */
import { safeEqual } from "./core";

/** Lietuviškas numeris -> tarptautinis: "8 612 34567" -> "+37061234567". Netinkamas -> "". */
export function normPhone(raw: string | null | undefined): string {
  let p = (raw ?? "").replace(/[\s()\-.]/g, "");
  if (p.startsWith("00")) p = `+${p.slice(2)}`;
  if (/^8\d{8}$/.test(p)) p = `+370${p.slice(1)}`;
  else if (/^6\d{7}$/.test(p)) p = `+370${p}`;
  else if (/^370\d{8}$/.test(p)) p = `+${p}`;
  return /^\+\d{8,15}$/.test(p) ? p : "";
}

/** Naršyklės / telefono sms: adresas. `?&body=` veikia ir iOS, ir Android. */
export const smsHref = (to: string, text: string) => `sms:${to}?&body=${encodeURIComponent(text)}`;

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signSms(secret: string, to: string, text: string): Promise<string> {
  return hmacHex(secret, `sms\n${to}\n${text}`);
}

export async function verifySms(secret: string, to: string, text: string, sig: string): Promise<boolean> {
  if (!secret || !sig) return false;
  return safeEqual(await signSms(secret, to, text), sig);
}

/** https adresas, kurį galima dėti į Telegram mygtuką. */
export async function smsRedirectUrl(base: string, secret: string, to: string, text: string): Promise<string> {
  const q = new URLSearchParams({ to, t: text, s: await signSms(secret, to, text) });
  return `${base}/sms?${q.toString()}`;
}

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Puslapis, kuris iškart bando atidaryti SMS programą ir rodo mygtuką, jei naršyklė neleido. */
export function smsPageHtml(to: string, text: string): string {
  const href = smsHref(to, text);
  return `<!doctype html><html lang="lt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Siųsti SMS</title>
<style>body{font-family:system-ui,sans-serif;margin:0;padding:24px 16px;background:#f6f7f9;color:#111}main{max-width:480px;margin:0 auto}a.b{display:block;text-align:center;background:#0a7d4f;color:#fff;font-weight:600;padding:16px;border-radius:12px;text-decoration:none;margin:16px 0}pre{white-space:pre-wrap;background:#fff;border:1px solid #ddd;border-radius:12px;padding:12px;font:inherit}small{color:#555}</style></head>
<body><main><h1 style="font-size:20px">SMS klientui</h1><p><small>Gavėjas: ${escHtml(to) || "pasirinksite žinučių programoje"}</small></p><pre>${escHtml(text)}</pre>
<a class="b" href="${escHtml(href)}">📱 Atidaryti žinutes</a><small>Jei žinučių programa neatsidarė, paspauskite mygtuką. Kompiuteryje šis mygtukas neveikia, atidarykite nuorodą telefone.</small></main>
<script>setTimeout(function(){location.href=${JSON.stringify(href).replace(/</g, "\\u003c")}},150)</script></body></html>`;
}
