import { AlertTriangle, CheckCircle2, ClipboardCheck, Droplets, Gauge, Receipt, ShieldCheck, ShieldPlus, XCircle } from "lucide-react";
import { carStatuses, type CarRow, type CarStatus, type StatusLevel } from "@/lib/cars/logic";
import { dayLabelLt } from "@/lib/dates";

// Spalva + piktograma + tekstas: būsena atpažįstama ir nematant spalvų.
const LEVEL: Record<StatusLevel, { box: string; icon: string; text: string; Mark: typeof XCircle | null }> = {
  expired: { box: "border-danger bg-red-50", icon: "bg-white text-danger", text: "text-danger", Mark: XCircle },
  warn: { box: "border-amber-500 bg-amber-50", icon: "bg-white text-amber-700", text: "text-amber-800", Mark: AlertTriangle },
  ok: { box: "border-go-dark bg-go-soft", icon: "bg-white text-go-dark", text: "text-go-dark", Mark: CheckCircle2 },
  none: { box: "border-black/25 bg-surface", icon: "bg-white text-muted", text: "text-muted", Mark: null },
};

const KIND_ICON: Record<CarStatus["kind"], typeof Gauge> = {
  inspection: ClipboardCheck, // techninė apžiūra
  road_tax: Receipt, // kelių mokestis
  insurance: ShieldCheck, // draudimas (OCTA)
  kasko: ShieldPlus, // kasko
  oil: Droplets, // tepalai
  km: Gauge, // kilometražas
};

const ISO = /\d{4}-\d{2}-\d{2}/g;
const ORDER: Record<StatusLevel, number> = { expired: 0, warn: 1, ok: 2, none: 3 };

/** „Techninė apžiūra iki“ + data -> pavadinimas be „iki“, o reikšmė „iki gruodžio 5 d.“ */
function present(s: CarStatus, today: string) {
  const isDeadline = s.kind === "inspection" || s.kind === "road_tax" || s.kind === "insurance" || s.kind === "kasko";
  const dated = isDeadline && /^\d{4}-\d{2}-\d{2}$/.test(s.value);
  return {
    label: isDeadline ? s.label.replace(/ iki$/, "") : s.label,
    value: dated ? `iki ${dayLabelLt(s.value, today)}` : s.value,
    meta: s.meta?.replace(ISO, (d) => dayLabelLt(d, today)),
  };
}

/**
 * Techninė apžiūra, kelių mokestis, draudimas, kasko, tepalai, kilometražas.
 * Problemos (pasibaigę, netrukus baigsis) rodomos pirmos ir per visą plotį; nenurodyti terminai surenkami į vieną eilutę,
 * kad kortelė nebūtų užkrauta tuščiais blokais.
 */
export default function CarStatusTiles({ car, today }: { car: CarRow; today: string }) {
  const all = carStatuses(car, today);
  const missing = all.filter((s) => s.level === "none" && s.value === "Nenurodyta");
  const shown = all.filter((s) => !missing.includes(s)).sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  return (
    <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
      {shown.map((s) => {
        const st = LEVEL[s.level];
        const Icon = KIND_ICON[s.kind];
        const p = present(s, today);
        const problem = s.level === "expired" || s.level === "warn";
        return (
          <div key={s.kind} className={`rounded-lg border-l-4 px-2 py-1.5 ${st.box} ${problem ? "col-span-2 flex gap-2 sm:col-span-1" : ""}`}>
            {/* Problemos: didelė piktograma šone. Tvarkoje esantys: maža piktograma prie pavadinimo, kad ilga data tilptų. */}
            {problem && <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${st.icon}`}><Icon size={20} aria-hidden /></span>}
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[11px] font-bold leading-tight text-muted">
                {!problem && <Icon size={14} aria-hidden className="shrink-0" />}
                <span>{p.label}</span>
              </p>
              <p className={`font-extrabold leading-tight text-ink ${problem ? "text-base" : "text-sm"}`}>{p.value}</p>
              <p className={`flex items-center gap-1 text-xs font-bold leading-tight ${st.text}`}>
                {st.Mark && <st.Mark size={13} aria-hidden className="shrink-0" />}
                <span>{s.detail}</span>
              </p>
              {p.meta && <p className="text-[11px] font-medium leading-tight text-muted">{p.meta}</p>}
            </div>
          </div>
        );
      })}
      {missing.length > 0 && (
        <p className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-dashed border-black/25 px-2.5 py-1.5 text-xs font-semibold text-muted sm:col-span-3">
          <span>Nenurodyta:</span>
          {missing.map((s) => {
            const Icon = KIND_ICON[s.kind];
            return (
              <span key={s.kind} className="inline-flex items-center gap-1">
                <Icon size={14} aria-hidden /> {s.label.replace(/ iki$/, "")}
              </span>
            );
          })}
        </p>
      )}
    </div>
  );
}
