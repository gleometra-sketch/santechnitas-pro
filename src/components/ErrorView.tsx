"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Draugiškas klaidos ekranas vietoj bendro „Application error“ (naudojamas error.tsx failuose). */
export default function ErrorView({ error, reset, home = "/" }: { error: Error & { digest?: string }; reset: () => void; home?: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <div role="alert" className="space-y-4 rounded-card bg-white p-6 shadow-card">
        <h1 className="text-2xl font-extrabold">Kažkas nepavyko</h1>
        <p className="text-muted">
          Atsiprašome, įvyko netikėta klaida. Bandykite dar kartą arba grįžkite į pradžią. Jei klaida kartojasi, nurodykite žemiau esantį kodą palaikymo komandai.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={reset} className="min-h-12 rounded-2xl bg-accent px-5 font-semibold text-white">
            Bandyti dar kartą
          </button>
          <Link href={home} className="flex min-h-12 items-center rounded-2xl border border-black/15 px-5 font-semibold">
            Į pradžią
          </Link>
        </div>
        {error.digest && <p className="text-xs text-muted">Klaidos kodas: {error.digest}</p>}
      </div>
    </main>
  );
}
