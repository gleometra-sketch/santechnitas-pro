import { createClient } from "@/lib/supabase/server";
import type { SessionContext } from "@/lib/auth/context";
import { isRepairCategory, type CarRow, type RepairRow } from "./logic";

const SELECT =
  "id, name, plate, vin, driver_id, active, needs_km, km, km_date, oil_last_km, oil_interval_km, oil_warn_km, reminder_days, inspection_until, road_tax_until, insurance_until, kasko_until, kasko_policy, insurance_policy";

export type CarsResult = { cars: CarRow[]; error: string | null };

/** Tas pats kaip getCars, bet praneša apie klaidą (pvz. nepaleista migracija 0015_cars.sql), o ne tyliai grąžina tuščią sąrašą. */
export async function getCarsResult(ctx: SessionContext): Promise<CarsResult> {
  if (!ctx.company) return { cars: [], error: null };
  const supabase = await createClient();
  const { data, error } = await supabase.from("cars").select(SELECT).eq("company_id", ctx.company.id).order("name", { ascending: true }).limit(200);
  if (error) {
    console.error("cars select:", error);
    return { cars: [], error: error.message };
  }
  return { cars: (data ?? []) as CarRow[], error: null };
}

/** RLS: administratorius gauna visus įmonės automobilius, vairuotojas – tik jam priskirtus. */
export async function getCars(ctx: SessionContext): Promise<CarRow[]> {
  return (await getCarsResult(ctx)).cars;
}

export type CarAssignmentRow = { carId: string; driverId: string | null; from: string; to: string | null };

export async function getCarAssignments(ctx: SessionContext): Promise<CarAssignmentRow[]> {
  if (!ctx.company) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("car_assignments")
    .select("car_id, driver_id, from_date, to_date")
    .eq("company_id", ctx.company.id)
    .order("from_date", { ascending: false })
    .limit(500);
  return (data ?? []).map((r: { car_id: string; driver_id: string | null; from_date: string; to_date: string | null }) => ({
    carId: r.car_id, driverId: r.driver_id, from: r.from_date, to: r.to_date,
  }));
}

export type RepairsResult = { repairs: RepairRow[]; error: string | null };

/** Remontų žurnalas (administratoriui – visi įmonės, vairuotojui – tik jo automobilio; atsirenka RLS). */
export async function getCarRepairs(ctx: SessionContext): Promise<RepairsResult> {
  if (!ctx.company) return { repairs: [], error: null };
  const { data, error } = await (await createClient())
    .from("car_repairs")
    .select("id, car_id, category, repaired_on, km, title, vendor, notes, cost")
    .eq("company_id", ctx.company.id)
    .order("repaired_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) {
    console.error("car_repairs select:", error);
    return { repairs: [], error: error.message };
  }
  type R = { id: string; car_id: string; category: string; repaired_on: string; km: number | null; title: string; vendor: string | null; notes: string | null; cost: number | string };
  return {
    repairs: ((data ?? []) as R[]).map((r) => ({ id: r.id, carId: r.car_id, category: isRepairCategory(r.category) ? r.category : "other", date: r.repaired_on, km: r.km, title: r.title, vendor: r.vendor, notes: r.notes, cost: Number(r.cost) })),
    error: null,
  };
}
