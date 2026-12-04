import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient } from "@/lib/supabase/server";
import { getActionContext } from "@/lib/auth/context";
import { promptText, PROMPT_CORE } from "@/lib/vocab/materials";
import { correctTranscript } from "@/lib/vocab/correct";

// Balso atpažinimas serveryje (atsarginis būdas, kai naršyklės SpeechRecognition neveikia, pvz. iPhone + lt-LT).
// Priima garso įrašą (POST, kūnas = garso failas), grąžina { text }.
// 1) Jei nustatytas ELEVENLABS_API_KEY – naudoja ElevenLabs Scribe (geriausia lietuvių kalbai).
// 2) Kitaip arba nepavykus – Cloudflare Workers AI (Whisper).

const MAX_BYTES = 6 * 1024 * 1024; // ~ iki 1–2 min. įrašo
const WHISPER = "@cf/openai/whisper-large-v3-turbo";

type Ai = { run: (model: string, input: Record<string, unknown>) => Promise<{ text?: string }> };
type Env = { AI?: Ai; ELEVENLABS_API_KEY?: string; ELEVENLABS_STT_MODEL?: string; ELEVENLABS_USE_KEYTERMS?: string };

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function elevenLabs(buf: ArrayBuffer, type: string, key: string, model: string, keyterms: boolean): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([buf], { type }), type.includes("webm") ? "audio.webm" : "audio.m4a");
  form.append("model_id", model);
  form.append("language_code", "lit"); // lietuvių (ISO 639-3)
  form.append("tag_audio_events", "false");
  if (keyterms) form.append("keyterms", JSON.stringify(PROMPT_CORE)); // nebūtina; įjungiama ELEVENLABS_USE_KEYTERMS=1
  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: form });
  if (!res.ok) throw new Error(`elevenlabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { text?: string };
  return (j.text ?? "").trim();
}

export async function POST(req: Request) {
  const ctx = await getActionContext();
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Mokama paslauga: tik aktyvios įmonės nariams (be įmonės ar pasibaigus prieigai – ne), kad nebūtų galima naudoti kitų sąskaita.
  if (!ctx.companyId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const supabase = await createClient();
  const { data: hasAccess } = await supabase.rpc("company_has_access", { cid: ctx.companyId });
  if (hasAccess !== true) return NextResponse.json({ error: "access-expired" }, { status: 403 });

  // Per didelį failą atmetame dar jo neįkėlę į atmintį.
  if (Number(req.headers.get("content-length") ?? "0") > MAX_BYTES) return NextResponse.json({ error: "too-large" }, { status: 413 });
  const type = (req.headers.get("content-type") || "audio/mp4").split(";")[0].trim().toLowerCase();
  if (!type.startsWith("audio/") && type !== "video/webm" && type !== "video/mp4") return NextResponse.json({ error: "unsupported-type" }, { status: 415 });

  const buf = await req.arrayBuffer();
  if (buf.byteLength < 500) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (buf.byteLength > MAX_BYTES) return NextResponse.json({ error: "too-large" }, { status: 413 });

  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as Env;
  const key = e.ELEVENLABS_API_KEY ?? process.env.ELEVENLABS_API_KEY;

  if (key) {
    try {
      const useKeyterms = (e.ELEVENLABS_USE_KEYTERMS ?? process.env.ELEVENLABS_USE_KEYTERMS) === "1";
      const text = await elevenLabs(buf, type, key, e.ELEVENLABS_STT_MODEL ?? process.env.ELEVENLABS_STT_MODEL ?? "scribe_v2", useKeyterms);
      return NextResponse.json({ text: correctTranscript(text), engine: "elevenlabs" });
    } catch (err) {
      console.error("transcribe (elevenlabs):", err); // krentame į Workers AI
    }
  }

  if (!e.AI) return NextResponse.json({ error: "ai-not-configured" }, { status: 503 });
  try {
    const out = await e.AI.run(WHISPER, { audio: toBase64(buf), task: "transcribe", language: "lt", initial_prompt: promptText() });
    return NextResponse.json({ text: correctTranscript((out.text ?? "").trim()), engine: "workers-ai" });
  } catch (err) {
    console.error("transcribe (workers-ai):", err);
    return NextResponse.json({ error: "transcribe-failed" }, { status: 502 });
  }
}
