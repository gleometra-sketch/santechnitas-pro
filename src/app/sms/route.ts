import { smsPageHtml, verifySms } from "@/lib/telegram/sms";

export const dynamic = "force-dynamic";

/** Atidaro telefono SMS programą su paruoštu tekstu. Be teisingo parašo (HMAC) puslapis nerodomas. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const to = u.searchParams.get("to") ?? "";
  const text = u.searchParams.get("t") ?? "";
  const sig = u.searchParams.get("s") ?? "";
  const ok = text.length > 0 && text.length <= 1000 && /^(\+\d{8,15})?$/.test(to) && (await verifySms(process.env.TELEGRAM_WEBHOOK_SECRET ?? "", to, text, sig));
  if (!ok) return new Response("Nuoroda negalioja.", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(smsPageHtml(to, text), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}
