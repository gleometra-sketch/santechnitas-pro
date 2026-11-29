import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient } from "@/lib/supabase/server";

// Balso atpažinimas serveryje (atsarginis būdas, kai naršyklės SpeechRecognition neveikia, pvz. iPhone + lt-LT).
// Priima garso įrašą (POST, kūnas = garso failas), grąžina { text }.

const MAX_BYTES = 6 * 1024 * 1024; // ~ iki 1–2 min. įrašo
const MODEL = "@cf/openai/whisper-large-v3-turbo";

type Ai = { run: (model: string, input: Record<string, unknown>) => Promise<{ text?: string }> };

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const buf = await req.arrayBuffer();
  if (buf.byteLength < 500) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (buf.byteLength > MAX_BYTES) return NextResponse.json({ error: "too-large" }, { status: 413 });

  const { env } = await getCloudflareContext({ async: true });
  const ai = (env as unknown as { AI?: Ai }).AI;
  if (!ai) return NextResponse.json({ error: "ai-not-configured" }, { status: 503 });

  try {
    const out = await ai.run(MODEL, {
      audio: toBase64(buf),
      task: "transcribe",
      language: "lt",
      initial_prompt: "Santechnikos darbai: vamzdis, mova, alkūnė, radiatorius, vožtuvas, kranas, katilas, kanalizacija.",
    });
    return NextResponse.json({ text: (out.text ?? "").trim() });
  } catch (e) {
    console.error("transcribe:", e);
    return NextResponse.json({ error: "transcribe-failed" }, { status: 502 });
  }
}
