"use client";

import { useEffect, useState } from "react";
import { promoFromSearch, savePromo } from "@/lib/billing/promoStorage";

/**
 * Jei nuoroda turi nuolaidos kodą (pvz. ?kodas=LAUKAS20 iš socialinio tinklo), jį išsaugo naršyklėje,
 * kad apmokėjimo metu kodas būtų jau įvestas. Trumpai parodo patvirtinimą.
 */
export default function PromoCapture() {
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    const c = promoFromSearch(window.location.search);
    if (!c) return;
    savePromo(c);
    setCode(c);
    const id = setTimeout(() => setCode(null), 8000);
    return () => clearTimeout(id);
  }, []);

  if (!code) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl bg-navy p-3 text-center text-sm font-semibold text-white shadow-card">
      Nuolaidos kodas <span className="tabular-nums">{code}</span> išsaugotas. Pritaikysime jį renkantis planą.
    </div>
  );
}
