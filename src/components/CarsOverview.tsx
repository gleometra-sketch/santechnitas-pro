import Link from "next/link";
import CarKmForm from "@/components/CarKmForm";
import CarStatusTiles from "@/components/CarStatusTiles";
import { categoryLabel, sortRepairs, type CarRow, type RepairRow } from "@/lib/cars/logic";

/**
 * Automobilių skiltis visiems: vairuotojas mato savo automobilį ir įveda kilometražą,
 * administratorius mato visus įmonės automobilius ir nuorodą į tvarkymą.
 */
export default function CarsOverview({ cars, today, userId, admin, repairs = [] }: { cars: CarRow[]; today: string; userId: string; admin: boolean; repairs?: RepairRow[] }) {
  return (
    <div className="space-y-3">
      {admin && (
        <Link href="/valdymas/automobiliai" className="flex min-h-12 items-center justify-center rounded-2xl bg-accent px-5 font-semibold text-white">
          Tvarkyti automobilius (pridėti, redaguoti, priskirti)
        </Link>
      )}
      {cars.length === 0 && (
        <p className="rounded-2xl bg-white p-4 text-muted shadow-card">
          {admin ? "Automobilių dar nėra. Pridėkite pirmąjį per „Tvarkyti automobilius“." : "Jums automobilis nepriskirtas."}
        </p>
      )}
      {cars.map((car) => {
        const mine = car.driver_id === userId;
        const history = sortRepairs(repairs.filter((r) => r.carId === car.id)).slice(0, 30);
        return (
          <article key={car.id} className="rounded-2xl bg-white p-3 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="min-w-0 truncate text-base font-extrabold">
                {car.name} <span className="font-bold text-muted">{car.plate}</span>
                {mine && <span className="ml-1.5 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent-dark">Mano</span>}
              </h2>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${car.active ? "bg-go-soft text-go-dark" : "bg-surface text-muted"}`}>
                {car.active ? "Aktyvus" : "Neaktyvus"}
              </span>
            </div>

            <CarStatusTiles car={car} today={today} />

            {mine && car.active && <CarKmForm carId={car.id} km={car.km} reminderDays={car.reminder_days} />}
            {history.length > 0 && (
              <details className="mt-3 rounded-xl border border-black/10 p-3 text-sm">
                <summary className="cursor-pointer font-semibold">Remontų ir priežiūros istorija <span className="font-normal text-muted">({history.length})</span></summary>
                <ul className="mt-2 divide-y divide-black/10">
                  {history.map((r) => (
                    <li key={r.id} className="py-1.5">
                      <p className="font-semibold">{r.title} <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">{categoryLabel(r.category)}</span></p>
                      <p className="text-xs text-muted">{r.date}{r.km !== null ? ` · ${r.km.toLocaleString("lt-LT")} km` : ""}{r.vendor ? ` · ${r.vendor}` : ""}</p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {mine && !car.active && <p className="mt-2 text-sm text-muted">Automobilis laikinai neaktyvus: kilometražo priminimai sustabdyti.</p>}
          </article>
        );
      })}
    </div>
  );
}
