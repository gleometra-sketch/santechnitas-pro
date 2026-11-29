"use client";

import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { micErrorText } from "@/lib/mic";
import { correctTranscript } from "@/lib/vocab/correct";

// Atgalinis suderinamumas: anksčiau micErrorText buvo eksportuojamas iš šio failo.
export { micErrorText };

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous?: boolean;
  maxAlternatives?: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string; message?: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

const LANG = "lt-LT";
const MAX_LISTEN_MS = 20000; // jei naršyklė nieko nepraneša, mygtukas vis tiek atsistato
const MAX_RECORD_MS = 60000;
const MODE_KEY = "darboritmas-mic-mode"; // "record" = naršyklės balso atpažinimas šiame telefone neveikia

type Phase = "idle" | "listening" | "recording" | "transcribing";

const readMode = () => { try { return localStorage.getItem(MODE_KEY); } catch { return null; } };
const saveMode = (v: string) => { try { localStorage.setItem(MODE_KEY, v); } catch { /* privatus režimas */ } };
const pickMime = () =>
  typeof MediaRecorder === "undefined"
    ? undefined
    : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));

/**
 * Balso įvedimas (lietuvių k.). Pirmiausia naršyklės balso atpažinimas; jei jis neveikia
 * (pvz. iPhone „service-not-allowed“), įrašome garsą ir atpažįstame serveryje (/api/transcribe).
 */
export default function MicButton({
  onText,
  onError,
  label = "Įrašyti balsu",
  large = false,
}: {
  onText: (text: string) => void;
  onError?: (message: string) => void;
  label?: string;
  large?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const recRef = useRef<SpeechRec | null>(null);
  const mrRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const heard = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  const finish = () => {
    clearTimer();
    recRef.current = null;
    setPhase("idle");
  };
  useEffect(() => () => {
    clearTimer();
    try { recRef.current?.stop(); } catch { /* jau sustabdytas */ }
    try { if (mrRef.current && mrRef.current.state !== "inactive") { mrRef.current.onstop = null; mrRef.current.stop(); } } catch { /* jau sustabdytas */ }
    releaseStream();
  }, []);

  // ---------- Atsarginis būdas: įrašas + serveris ----------
  const upload = async (blob: Blob) => {
    setPhase("transcribing");
    try {
      const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": blob.type || "audio/mp4" }, body: blob });
      if (!res.ok) throw new Error(String(res.status));
      const { text } = (await res.json()) as { text?: string };
      if (text && text.trim()) onText(text.trim());
      else onError?.(micErrorText("no-speech"));
    } catch {
      onError?.(micErrorText("transcribe-failed"));
    } finally {
      setPhase("idle");
    }
  };

  const startRecording = async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return onError?.(micErrorText("start-failed"));
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const n = (e as { name?: string })?.name;
      return onError?.(micErrorText(n === "NotAllowedError" ? "not-allowed" : n === "NotFoundError" || n === "NotReadableError" ? "audio-capture" : "start-failed"));
    }
    streamRef.current = stream;
    const mime = pickMime();
    const chunks: Blob[] = [];
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    } catch {
      releaseStream();
      return onError?.(micErrorText("start-failed"));
    }
    mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    mr.onstop = () => {
      clearTimer();
      releaseStream();
      mrRef.current = null;
      const blob = new Blob(chunks, { type: mr.mimeType || mime || "audio/mp4" });
      if (blob.size < 500) { setPhase("idle"); return onError?.(micErrorText("no-speech")); }
      void upload(blob);
    };
    mrRef.current = mr;
    mr.start();
    setPhase("recording");
    timer.current = setTimeout(() => { try { mr.stop(); } catch { /* jau sustabdytas */ } }, MAX_RECORD_MS);
  };

  // ---------- Pagrindinis būdas: naršyklės balso atpažinimas ----------
  const begin = (Ctor: new () => SpeechRec) => {
    const rec = new Ctor();
    rec.lang = LANG;
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let errored = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim();
      if (text) {
        heard.current = true;
        onText(correctTranscript(text));
      }
    };
    rec.onerror = (e) => {
      errored = true;
      console.warn("Balso įvedimas:", e?.error, e?.message);
      if (recRef.current !== rec) return;
      finish();
      // Naršyklės paslauga lietuvių kalbai nepasiekiama (iPhone): įrašome garsą ir atpažįstame serveryje.
      if (e?.error === "service-not-allowed" || e?.error === "language-not-supported") {
        saveMode("record");
        void startRecording();
        return;
      }
      onError?.(micErrorText(e?.error));
    };
    rec.onend = () => {
      if (recRef.current !== rec) return;
      finish();
      // Safari dažnai baigia be teksto ir be klaidos: parodome priežastį, kad mygtukas neatrodytų sugedęs.
      if (!heard.current && !errored) onError?.(micErrorText("no-result"));
    };
    recRef.current = rec;
    setPhase("listening");
    try {
      rec.start();
    } catch (e) {
      finish();
      onError?.(micErrorText((e as { name?: string })?.name === "InvalidStateError" ? "busy" : "start-failed"));
      return;
    }
    clearTimer();
    timer.current = setTimeout(() => { try { rec.stop(); } catch { /* jau sustabdytas */ } }, MAX_LISTEN_MS);
  };

  const toggle = () => {
    if (phase === "transcribing") return;
    if (phase === "recording") { try { mrRef.current?.stop(); } catch { setPhase("idle"); } return; }
    if (phase === "listening") { try { recRef.current?.stop(); } catch { finish(); } return; }
    onError?.("");
    heard.current = false;
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor || readMode() === "record") { void startRecording(); return; }
    begin(Ctor);
  };

  const active = phase === "listening" || phase === "recording";
  const busy = phase === "transcribing";
  const state = active ? "border-danger bg-red-50 text-danger" : "border-black/15 bg-white text-ink";
  const text = busy ? "Atpažįstu..." : active ? "Klausau..." : "Balsu";
  if (large) {
    return (
      <button type="button" onClick={toggle} disabled={busy} aria-pressed={active} className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border font-semibold disabled:opacity-60 ${state}`}>
        <Mic size={20} aria-hidden /> {text}
      </button>
    );
  }
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={active} aria-label={active ? "Sustabdyti įrašymą" : label} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border disabled:opacity-60 ${state}`}>
      <Mic size={22} aria-hidden />
    </button>
  );
}
