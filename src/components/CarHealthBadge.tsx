import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { carHealth, type CarRow } from "@/lib/cars/logic";

/** Greita apžvalga kortelės antraštėje: kiek punktų pasibaigę / reikalauja dėmesio, arba „Viskas gerai“. */
export default function CarHealthBadge({ car, today }: { car: CarRow; today: string }) {
  if (!car.active) return <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-muted">Neaktyvus</span>;
  const h = carHealth(car, today);
  const base = "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold";
  if (h.expired > 0) return <span className={`${base} bg-red-50 text-danger`}><XCircle size={14} aria-hidden />Pasibaigė: {h.expired}</span>;
  if (h.warn > 0) return <span className={`${base} bg-amber-50 text-amber-800`}><AlertTriangle size={14} aria-hidden />Dėmesio: {h.warn}</span>;
  return <span className={`${base} bg-go-soft text-go-dark`}><CheckCircle2 size={14} aria-hidden />Viskas gerai</span>;
}
