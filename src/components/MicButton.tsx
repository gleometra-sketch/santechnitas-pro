"use client";

import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { fallbackLang, micErrorText } from "@/lib/mic";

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

/** Balso įvedimas (lietuvių k.). Gautą tekstą perduoda per onText; klaidas – per onError. */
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
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const heard = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const finish = () => {
    clearTimer();
    recRef.current = null;
    setListening(false);
  };
  useEffect(() => () => { clearTimer(); try { recRef.current?.stop(); } catch { /* jau sustabdytas */ } }, []);

  const begin = (Ctor: new () => SpeechRec, lang: string, retried: boolean) => {
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let errored = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim();
      if (text) {
        heard.current = true;
        onText(text);
      }
    };
    rec.onerror = (e) => {
      errored = true;
      console.warn("Balso įvedimas:", e?.error, e?.message);
      const alt = e?.error === "language-not-supported" && !retried ? fallbackLang(lang, navigator.language) : null;
      if (alt && recRef.current === rec) return begin(Ctor, alt, true); // bandome įrenginio kalbą
      if (recRef.current === rec) finish();
      onError?.(micErrorText(e?.error));
    };
    rec.onend = () => {
      if (recRef.current !== rec) return; // seno seanso pabaiga (pvz. po pakartotinio bandymo)
      finish();
      // Safari dažnai baigia be teksto ir be klaidos: parodome priežastį, kad mygtukas neatrodytų sugedęs.
      if (!heard.current && !errored) onError?.(micErrorText("no-result"));
    };
    recRef.current = rec;
    setListening(true);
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
    if (listening) {
      try { recRef.current?.stop(); } catch { finish(); }
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return onError?.("Šioje naršyklėje balso įvedimas nepalaikomas. Rašykite tekstu.");
    onError?.("");
    heard.current = false;
    begin(Ctor, LANG, false);
  };

  const state = listening ? "border-danger bg-red-50 text-danger" : "border-black/15 bg-white text-ink";
  if (large) {
    return (
      <button type="button" onClick={toggle} aria-pressed={listening} className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border font-semibold ${state}`}>
        <Mic size={20} aria-hidden /> {listening ? "Klausau..." : "Balsu"}
      </button>
    );
  }
  return (
    <button type="button" onClick={toggle} aria-pressed={listening} aria-label={listening ? "Sustabdyti įrašymą" : label} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${state}`}>
      <Mic size={22} aria-hidden />
    </button>
  );
}
