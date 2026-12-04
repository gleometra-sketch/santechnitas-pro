"use client";

import { useState, useTransition } from "react";
import { deleteCarRepair, saveCarRepair } from "@/lib/cars/actions";
import { REPAIR_CATEGORIES, categoryLabel, fmtEur, sortRepairs, summarizeRepairs, type CarRow, type RepairRow } from "@/lib/cars/logic";
import { Field, inputCls, primaryBtn } from "./ui";
import { dayLabelLt } from "@/lib/dates";

type Note = { ok: boolean; text: string } | null;
type Form = { id?: string; category: string; date: string; km: string; title: string; vendor: string; cost: string; notes: string };

const empty = (today: string): Form => ({ category: "repair", date: today, km: "", title: "", vendor: "", cost: "", notes: "" });
const fromRow = (r: RepairRow): Form => ({
  id: r.id, category: r.category, date: r.date, km: r.km === null ? "" : String(r.km), title: r.title, vendor: r.vendor ?? "",
  cost: String(r.cost).replace(".", ","), notes: r.notes ?? "",
});

const smallBtn = "min-h-10 rounded-xl border border-black/15 px-3 text-sm font-semibold disabled:opacity-60";

/** Vieno automobilio remonto žurnalas: kas, kada, kiek km, kur ir už kiek; sumos pagal metus. */
export default function CarRepairs({ car, repairs, today, onMsg }: { car: CarRow; repairs: RepairRow[]; today: string; onMsg: (m: Note) => void }) {
  const [f, setF] = useState<Form>(() => empty(today));
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const list = sortRepairs(repairs);
  const sum = summarizeRepairs(list, today);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const save = () =>
    start(async () => {
      const r = await saveCarRepair({ ...f, carId: car.id });
      onMsg(r.ok ? { ok: true, text: r.message ?? "Išsaugota." } : { ok: false, text: r.error });
      if (r.ok) setF(empty(today));
    });
  const remove = (r: RepairRow) => {
    if (!confirm(`Ištrinti remonto įrašą „${r.title}“?`)) return;
    start(async () => {
      const res = await deleteCarRepair(r.id);
      onMsg(res.ok ? { ok: true, text: res.message ?? "Ištrinta." } : { ok: false, text: res.error });
    });
  };

  return (
    <details className="mt-3 rounded-xl border border-black/10 p-3" open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer font-semibold">
        Remontas ir išlaidos <span className="font-normal text-muted">· {sum.count} įr. · iš viso {fmtEur(sum.total)}</span>
      </summary>

      <div className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-surface px-3 py-2"><p className="text-xs font-bold text-muted">Šiais metais</p><p className="text-base font-extrabold tabular-nums">{fmtEur(sum.thisYear)}</p></div>
          <div className="rounded-lg bg-surface px-3 py-2"><p className="text-xs font-bold text-muted">Iš viso</p><p className="text-base font-extrabold tabular-nums">{fmtEur(sum.total)}</p></div>
        </div>
        {sum.byCategory.length > 1 && (
          <ul className="flex flex-wrap gap-1.5 text-xs font-semibold text-muted">
            {sum.byCategory.map((c) => <li key={c.category} className="rounded-full bg-surface px-2.5 py-1">{categoryLabel(c.category)}: {fmtEur(c.total)}</li>)}
          </ul>
        )}
        {sum.byYear.length > 1 && (
          <ul className="flex flex-wrap gap-1.5 text-xs font-semibold text-muted">
            {sum.byYear.map((y) => <li key={y.year} className="rounded-full bg-surface px-2.5 py-1">{y.year}: {fmtEur(y.total)} ({y.count})</li>)}
          </ul>
        )}

        {list.length === 0 && <p className="text-sm text-muted">Įrašų dar nėra.</p>}
        <ul className="divide-y divide-black/10">
          {list.map((r) => (
            <li key={r.id} className="py-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{r.title} <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">{categoryLabel(r.category)}</span></p>
                  <p className="text-xs text-muted">{dayLabelLt(r.date, today)}{r.km !== null ? ` · ${r.km.toLocaleString("lt-LT")} km` : ""}{r.vendor ? ` · ${r.vendor}` : ""}</p>
                  {r.notes && <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted">{r.notes}</p>}
                </div>
                <p className="shrink-0 font-extrabold tabular-nums">{fmtEur(r.cost)}</p>
              </div>
              <div className="mt-1 flex gap-1.5">
                <button disabled={pending} onClick={() => { setF(fromRow(r)); setOpen(true); }} className={smallBtn}>Redaguoti</button>
                <button disabled={pending} onClick={() => remove(r)} className={`${smallBtn} text-danger`}>Ištrinti</button>
              </div>
            </li>
          ))}
        </ul>

        <div className="rounded-xl bg-surface p-3">
          <p className="font-semibold">{f.id ? "Redaguoti įrašą" : "Pridėti išlaidą ar remontą"}</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Kategorija">
                <select value={f.category} onChange={set("category")} className={inputCls}>
                  {REPAIR_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Data"><input type="date" value={f.date} onChange={set("date")} className={inputCls} /></Field>
            <Field label="Kilometražas (neprivaloma)"><input inputMode="numeric" value={f.km} onChange={set("km")} placeholder={String(car.km)} className={inputCls} /></Field>
            <div className="sm:col-span-2"><Field label="Už ką mokėta"><input value={f.title} onChange={set("title")} placeholder="pvz. Stabdžių kaladėlės; Kasko 2026–2027" className={inputCls} /></Field></div>
            <Field label="Servisas (neprivaloma)"><input value={f.vendor} onChange={set("vendor")} className={inputCls} /></Field>
            <Field label="Kaina, € (su PVM)"><input inputMode="decimal" value={f.cost} onChange={set("cost")} placeholder="0,00" className={inputCls} /></Field>
            <div className="sm:col-span-2"><Field label="Pastabos (neprivaloma)"><textarea value={f.notes} onChange={set("notes")} rows={2} className={`${inputCls} min-h-0 py-2`} /></Field></div>
          </div>
          <div className="mt-3 flex gap-2">
            <button disabled={pending} onClick={save} className={primaryBtn}>{pending ? "Saugoma..." : f.id ? "Išsaugoti pakeitimus" : "Įrašyti"}</button>
            {f.id && <button disabled={pending} onClick={() => setF(empty(today))} className="min-h-12 rounded-2xl border border-black/15 px-4 font-semibold">Atšaukti</button>}
          </div>
        </div>
      </div>
    </details>
  );
}
