"use client";

import { useEffect, useRef, useState } from "react";

type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string; message?: string }) => void) | null;
  start: () => void;
  stop: () => void;
};
type RecCtor = new () => Rec;

const LANGS: { value: string; label: string }[] = [
  { value: "lt-LT", label: "lt-LT (lietuvių)" },
  { value: "", label: "(be kalbos: telefono numatytoji)" },
  { value: "en-US", label: "en-US (anglų)" },
  { value: "pl-PL", label: "pl-PL (lenkų)" },
  { value: "ru-RU", label: "ru-RU (rusų)" },
];

const t = () => new Date().toLocaleTimeString("lt-LT");

/**
 * Mikrofono diagnostika: parodo, ar problema yra leidimas, balso atpažinimo paslauga ar kalba (lt-LT).
 * Rezultatus galima nukopijuoti ir atsiųsti kūrėjui.
 */
export default function MicDiagnostics() {
  const [info, setInfo] = useState<string[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [lang, setLang] = useState("lt-LT");
  const [running, setRunning] = useState(false);
  const recRef = useRef<Rec | null>(null);
  const add = (line: string) => setLog((l) => [...l, `${t()}  ${line}`]);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
    const standalone = (navigator as unknown as { standalone?: boolean }).standalone === true || window.matchMedia("(display-mode: standalone)").matches;
    const lines = [
      `Naršyklė: ${navigator.userAgent}`,
      `Kalbos: ${navigator.languages?.join(", ") || navigator.language}`,
      `Adresas: ${location.protocol}//${location.host} (${window.isSecureContext ? "saugus https" : "NESAUGUS, mikrofonas neveiks"})`,
      `Pridėta prie pagrindinio ekrano (standalone): ${standalone ? "taip" : "ne"}`,
      `navigator.mediaDevices.getUserMedia: ${typeof navigator.mediaDevices?.getUserMedia === "function" ? "yra" : "NĖRA"}`,
      `SpeechRecognition: ${w.SpeechRecognition ? "yra" : "nėra"}; webkitSpeechRecognition: ${w.webkitSpeechRecognition ? "yra" : "NĖRA"}`,
    ];
    setInfo(lines);
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((s) => setInfo((i) => [...i, `Mikrofono leidimo būsena (Permissions API): ${s.state}`]))
      .catch(() => setInfo((i) => [...i, "Mikrofono leidimo būsena: Permissions API nepalaikomas (normalu iPhone)"]));
  }, []);

  const testPermission = async () => {
    add("Tikrinu mikrofono leidimą (getUserMedia)...");
    if (!navigator.mediaDevices?.getUserMedia) return add("KLAIDA: getUserMedia nėra (nesaugus adresas ar nepalaikoma).");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tracks = stream.getAudioTracks();
      add(`OK: mikrofonas leidžiamas (${tracks.length} takelis: ${tracks[0]?.label || "be pavadinimo"})`);
      stream.getTracks().forEach((x) => x.stop());
    } catch (e) {
      const err = e as DOMException;
      add(`KLAIDA: ${err.name}: ${err.message}`);
    }
  };

  const testSpeech = () => {
    const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return add("KLAIDA: balso atpažinimo API šioje naršyklėje nėra.");
    if (running) {
      recRef.current?.stop();
      return;
    }
    add(`--- Balso atpažinimas, kalba: ${lang || "(numatytoji)"}. Po signalo ištarkite kelis žodžius ---`);
    const rec = new Ctor();
    if (lang) rec.lang = lang;
    rec.interimResults = false;
    rec.continuous = false;
    rec.onstart = () => add("start");
    rec.onaudiostart = () => add("audiostart (mikrofonas pradėtas naudoti)");
    rec.onsoundstart = () => add("soundstart (girdimas garsas)");
    rec.onspeechstart = () => add("speechstart (girdima kalba)");
    rec.onresult = (e) => {
      const r = Array.from(e.results).map((x) => `„${x[0].transcript}“ (patikimumas ${Math.round((x[0].confidence ?? 0) * 100)} %)`).join(" ");
      add(`RESULT: ${r}`);
    };
    rec.onerror = (e) => add(`KLAIDA: kodas=${e.error ?? "?"}${e.message ? `, pranešimas=${e.message}` : ""}`);
    rec.onend = () => {
      add("end");
      setRunning(false);
    };
    recRef.current = rec;
    setRunning(true);
    try {
      rec.start();
    } catch (e) {
      setRunning(false);
      add(`KLAIDA paleidžiant: ${(e as Error).name}: ${(e as Error).message}`);
    }
  };

  const copy = async () => {
    const text = ["== DarboRitmas mikrofono diagnostika ==", ...info, "", ...log].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      add("Rezultatas nukopijuotas. Įklijuokite jį kūrėjui.");
    } catch {
      add("Nepavyko nukopijuoti automatiškai: pažymėkite tekstą rankiniu būdu.");
    }
  };

  const btn = "min-h-12 w-full rounded-2xl border border-black/15 bg-white px-4 font-semibold";
  return (
    <div className="space-y-4">
      <section className="rounded-card bg-white p-4 shadow-card">
        <h2 className="mb-2 text-lg font-bold">Įrenginys</h2>
        <ul className="space-y-1 break-words text-sm">
          {info.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      </section>

      <section className="space-y-2 rounded-card bg-white p-4 shadow-card">
        <h2 className="text-lg font-bold">1. Mikrofono leidimas</h2>
        <button onClick={testPermission} className={btn}>Patikrinti mikrofoną</button>
        <h2 className="pt-2 text-lg font-bold">2. Balso atpažinimas</h2>
        <label className="block text-sm font-medium text-muted">
          Kalba
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-black/15 bg-white px-3 text-base text-ink">
            {LANGS.map((l) => <option key={l.label} value={l.value}>{l.label}</option>)}
          </select>
        </label>
        <button onClick={testSpeech} className={`${btn} ${running ? "border-danger bg-red-50 text-danger" : ""}`}>{running ? "Klausau... (sustabdyti)" : "Išbandyti balso atpažinimą"}</button>
      </section>

      <section className="rounded-card bg-white p-4 shadow-card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Rezultatas</h2>
          <button onClick={copy} className="min-h-10 rounded-xl border border-black/15 px-3 text-sm font-semibold">Kopijuoti</button>
        </div>
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-surface p-3 text-xs">{log.length ? log.join("\n") : "Dar nieko neišbandyta."}</pre>
      </section>
    </div>
  );
}
