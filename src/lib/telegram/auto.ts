/**
 * Automobiliai per Telegram: /auto, /km, /remontas, /ta, /tepalai, dialogai ir mygtukai.
 * Veikia tik įmonės savininkui / administratoriui (adminScopes tikrina kiekvieną kartą).
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { REPAIR_CATEGORIES, validateKm, type CarRow, type RepairRow } from "@/lib/cars/logic";
import { todayKey } from "@/lib/dates";
import { answerCallbackQuery, editMessage, sendMessage, type InlineKeyboard } from "./api";
import { adminScopes, type Scope, type CallbackQuery } from "./commands";
import { esc } from "./core";
import { addMonthsKey, dateField, normPlate, parseDateInput, parseKmInput, parseRepairInput, splitPlate } from "./autoParse";
import { carCardText, carKeyboard, carListView, categoryKeyboard, dateActionKeyboard, dateMenuKeyboard, historyText } from "./autoView";

type Db = ReturnType<typeof createAdminClient>;
type CarWithCompany = CarRow & { company_id: string };

export const AUTO_COMMANDS: readonly string[] = ["auto", "km", "remontas", "ta", "tepalai", "atsaukti"];

const CAR_COLS =
  "id, company_id, name, plate, vin, driver_id, active, needs_km, km, km_date, oil_last_km, oil_interval_km, oil_warn_km, reminder_days, inspection_until, road_tax_until, insurance_until, kasko_until, kasko_policy, insurance_policy";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const isUuid = (s: string) => new RegExp(`^${UUID}$`, "i").test(s);
const NO_RIGHTS = "Šios komandos prieinamos tik įmonės savininkui ar administratoriui. Prijunkite Telegram programoje: <b>Valdymas → Telegram</b>.";

async function loadCars(db: Db, scopes: Scope[]): Promise<CarWithCompany[]> {
  const { data } = await db.from("cars").select(CAR_COLS).in("company_id", scopes.map((s) => s.companyId)).order("name", { ascending: true }).limit(300);
  return (data ?? []) as CarWithCompany[];
}

async function getCar(db: Db, scopes: Scope[], id: string): Promise<CarWithCompany | null> {
  if (!isUuid(id)) return null;
  const { data } = await db.from("cars").select(CAR_COLS).eq("id", id).in("company_id", scopes.map((s) => s.companyId)).maybeSingle();
  return (data as CarWithCompany | null) ?? null;
}

const scopeOf = (scopes: Scope[], car: CarWithCompany) => scopes.find((s) => s.companyId === car.company_id)!;

async function loadRepairs(db: Db, car: CarWithCompany, year: string) {
  const { data } = await db.from("car_repairs").select("id, car_id, category, repaired_on, km, title, vendor, notes, cost").eq("car_id", car.id).eq("company_id", car.company_id).order("repaired_on", { ascending: false }).order("created_at", { ascending: false }).limit(60);
  const rows: RepairRow[] = (data ?? []).map((r) => ({ id: r.id, carId: r.car_id, category: r.category ?? "other", date: r.repaired_on, km: r.km, title: r.title, vendor: r.vendor, notes: r.notes, cost: Number(r.cost) || 0 }));
  const yearTotal = rows.filter((r) => r.date.startsWith(year)).reduce((s, r) => s + Math.round(r.cost * 100), 0) / 100;
  return { rows, yearTotal };
}

/** Kortelė po pakeitimo: naujausi duomenys + (nebūtinas) patvirtinimas ir „Atšaukti“ mygtukas. */
async function cardView(db: Db, car: CarWithCompany, note?: string, undo?: { text: string; callback_data: string }[]) {
  const fresh = (await getCar(db, [{ companyId: car.company_id, companyName: "", userId: "" }], car.id)) ?? car;
  const today = todayKey();
  const { rows, yearTotal } = await loadRepairs(db, fresh, today.slice(0, 4));
  return { text: carCardText(fresh, today, rows, yearTotal, note), markup: carKeyboard(fresh.id, undo) };
}

/* ------------------------------------------------------------ veiksmai (bendri komandoms, dialogams ir mygtukams) */

type Result = { ok: true; note: string; undo?: { text: string; callback_data: string }[] } | { ok: false; error: string };

async function applyKm(db: Db, car: CarWithCompany, scope: Scope, km: number): Promise<Result> {
  if (!car.active) return { ok: false, error: "Automobilis neaktyvus." };
  const err = validateKm(km, car.km);
  if (err) return { ok: false, error: err };
  const { error } = await db.from("cars").update({ km, km_date: todayKey(), needs_km: false }).eq("id", car.id).eq("company_id", car.company_id);
  if (error) return { ok: false, error: "Nepavyko išsaugoti ridos." };
  await db.from("car_odometer_logs").insert({ company_id: car.company_id, car_id: car.id, km, logged_by: scope.userId });
  return { ok: true, note: `✅ Rida atnaujinta: <b>${km.toLocaleString("lt-LT")} km</b>` };
}

async function applyRepair(db: Db, car: CarWithCompany, scope: Scope, category: string, cost: number, title: string): Promise<Result> {
  const { data, error } = await db
    .from("car_repairs")
    .insert({ company_id: car.company_id, car_id: car.id, category, repaired_on: todayKey(), km: car.km > 0 ? car.km : null, title, cost, created_by: scope.userId })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Nepavyko išsaugoti įrašo." };
  return { ok: true, note: `✅ Įrašyta: ${esc(title)} – <b>${cost.toLocaleString("lt-LT", { style: "currency", currency: "EUR" })}</b>`, undo: [{ text: "↩️ Atšaukti įrašą", callback_data: `ur:${data.id}` }] };
}

async function applyOil(db: Db, car: CarWithCompany): Promise<Result> {
  if (car.km <= 0) return { ok: false, error: "Pirma įveskite automobilio ridą." };
  const { error } = await db.from("cars").update({ oil_last_km: car.km }).eq("id", car.id).eq("company_id", car.company_id);
  if (error) return { ok: false, error: "Nepavyko išsaugoti." };
  return { ok: true, note: `✅ Tepalai pakeisti ties <b>${car.km.toLocaleString("lt-LT")} km</b>`, undo: [{ text: "↩️ Atšaukti", callback_data: `uo:${car.id}:${car.oil_last_km}` }] };
}

async function applyDate(db: Db, car: CarWithCompany, code: string, value: string | null): Promise<Result> {
  const f = dateField(code);
  if (!f) return { ok: false, error: "Nežinomas terminas." };
  const old = (car as unknown as Record<string, string | null>)[f.col];
  const { error } = await db.from("cars").update({ [f.col]: value }).eq("id", car.id).eq("company_id", car.company_id);
  if (error) return { ok: false, error: "Nepavyko išsaugoti datos." };
  return { ok: true, note: `✅ ${f.label}: <b>${value ?? "ištrinta"}</b>`, undo: [{ text: "↩️ Atšaukti", callback_data: `ud:${car.id}:${f.code}:${old ?? "-"}` }] };
}

/* ------------------------------------------------------------ komandos */

const usage = {
  km: "Rašykite: /km ABC123 154300",
  remontas: "Rašykite: /remontas ABC123 85 Stabdžių kaladėlės",
  ta: "Rašykite: /ta ABC123 2027-05-14",
  tepalai: "Rašykite: /tepalai ABC123 (pažymi, kad tepalai pakeisti ties dabartine rida)",
};

export async function handleAutoCommand(db: Db, chatId: number, name: string, arg: string): Promise<void> {
  const say = (t: string, m?: InlineKeyboard) => sendMessage(chatId, t, m);
  if (name === "atsaukti") {
    const { data } = await db.from("telegram_pending").delete().eq("chat_id", chatId).select("chat_id");
    return void (await say(data && data.length ? "Atšaukta." : "Nėra ko atšaukti."));
  }
  const scopes = await adminScopes(db, chatId);
  if (scopes.length === 0) return void (await say(NO_RIGHTS));
  const cars = await loadCars(db, scopes);
  const today = todayKey();

  if (name === "auto" && !arg.trim()) {
    const v = carListView(cars, today);
    return void (await say(v.text, v.markup));
  }
  const split = splitPlate(arg, cars.map((c) => c.plate));
  if (!split) {
    return void (await say(arg.trim() ? `Automobilio „${esc(arg.split(/\s+/)[0])}“ nerasta. Sąrašas: /auto` : (usage[name as keyof typeof usage] ?? "Sąrašas: /auto")));
  }
  const matches = cars.filter((c) => normPlate(c.plate) === normPlate(split.plate));
  if (matches.length !== 1) return void (await say("Šis numeris rastas keliose įmonėse. Pasirinkite per /auto."));
  const car = matches[0];
  const scope = scopeOf(scopes, car);
  const show = async (r: Result) => {
    if (!r.ok) return void (await say(`⚠️ ${esc(r.error)}`));
    const v = await cardView(db, car, r.note, r.undo);
    await say(v.text, v.markup);
  };

  switch (name) {
    case "auto": {
      // /auto ABC123 [kasko|draudimas POLISO_NR]
      const m = /^(kasko|draudimas)\s+(.{1,60})$/i.exec(split.rest);
      if (!m) {
        const v = await cardView(db, car);
        return void (await say(v.text, v.markup));
      }
      const col = m[1].toLowerCase() === "kasko" ? "kasko_policy" : "insurance_policy";
      const { error } = await db.from("cars").update({ [col]: m[2].trim() }).eq("id", car.id).eq("company_id", car.company_id);
      return void (await show(error ? { ok: false, error: "Nepavyko išsaugoti poliso numerio." } : { ok: true, note: `✅ ${m[1].toLowerCase() === "kasko" ? "Kasko" : "Draudimo"} polisas: <b>${esc(m[2].trim())}</b>` }));
    }
    case "km": {
      const km = parseKmInput(split.rest);
      return void (await (km === null ? say(usage.km) : applyKm(db, car, scope, km).then(show)));
    }
    case "remontas": {
      const p = parseRepairInput(split.rest);
      return void (await (typeof p === "string" ? say(`${esc(p)}\n${usage.remontas}`) : applyRepair(db, car, scope, "repair", p.cost, p.title).then(show)));
    }
    case "ta": {
      const d = parseDateInput(split.rest);
      return void (await (d === null ? say(usage.ta) : applyDate(db, car, "i", d).then(show)));
    }
    case "tepalai":
      return void (await show(await applyOil(db, car)));
  }
}

/* ------------------------------------------------------------ dialogai (laukiantis atsakymas) */

async function setPending(db: Db, chatId: number, action: "km" | "repair" | "date", carId: string, data: Record<string, unknown> = {}) {
  await db.from("telegram_pending").upsert({ chat_id: chatId, action, car_id: carId, data, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() }, { onConflict: "chat_id" });
}

/** Tekstinis atsakymas į ankstesnį klausimą. Grąžina true, jei žinutė sunaudota. */
export async function handlePending(db: Db, chatId: number, text: string): Promise<boolean> {
  const { data: p } = await db.from("telegram_pending").select("action, car_id, data, expires_at").eq("chat_id", chatId).maybeSingle();
  if (!p) return false;
  if (new Date(p.expires_at).getTime() < Date.now()) {
    await db.from("telegram_pending").delete().eq("chat_id", chatId);
    return false;
  }
  const scopes = await adminScopes(db, chatId);
  const car = scopes.length ? await getCar(db, scopes, p.car_id) : null;
  if (!car) {
    await db.from("telegram_pending").delete().eq("chat_id", chatId);
    await sendMessage(chatId, "Automobilis nerastas arba neturite teisės. /auto");
    return true;
  }
  const scope = scopeOf(scopes, car);
  const retry = (msg: string) => sendMessage(chatId, `⚠️ ${esc(msg)}\n\n/atsaukti – nutraukti`);
  let r: Result;
  if (p.action === "km") {
    const km = parseKmInput(text);
    if (km === null) return void (await retry("Įveskite tik skaičių, pvz. 154300.")), true;
    r = await applyKm(db, car, scope, km);
  } else if (p.action === "repair") {
    const parsed = parseRepairInput(text);
    if (typeof parsed === "string") return void (await retry(parsed)), true;
    const cat = String((p.data as { category?: string }).category ?? "repair");
    r = await applyRepair(db, car, scope, REPAIR_CATEGORIES.some((c) => c.id === cat) ? cat : "repair", parsed.cost, parsed.title);
  } else {
    const d = parseDateInput(text);
    if (d === null) return void (await retry("Datą rašykite taip: 2027-05-14.")), true;
    r = await applyDate(db, car, String((p.data as { field?: string }).field ?? ""), d);
  }
  if (!r.ok) return void (await retry(r.error)), true;
  await db.from("telegram_pending").delete().eq("chat_id", chatId);
  const v = await cardView(db, car, r.note, r.undo);
  await sendMessage(chatId, v.text, v.markup);
  return true;
}

/* ------------------------------------------------------------ mygtukai */

export const AUTO_CALLBACK = /^(al|ac|ak|ar|rc|ao|ad|df|dp|dq|ah|ur|uo|ud)(?::|$)/;

export async function handleAutoCallback(db: Db, cq: CallbackQuery): Promise<void> {
  const chatId = cq.message?.chat.id;
  const messageId = cq.message?.message_id;
  const toast = (t: string) => answerCallbackQuery(cq.id, t);
  if (!chatId || !messageId || cq.message?.chat.type !== "private") return void (await toast("Nežinomas veiksmas."));
  const scopes = await adminScopes(db, chatId);
  if (scopes.length === 0) return void (await toast("Neturite teisės."));
  const [op, a, b, c] = (cq.data ?? "").split(":");
  const edit = (t: string, m?: InlineKeyboard) => editMessage(chatId, messageId, t, m);
  const today = todayKey();

  if (op === "al") {
    const v = carListView(await loadCars(db, scopes), today);
    await toast("");
    return void (await edit(v.text, v.markup));
  }

  // ur: a = remonto id (ne automobilio)
  if (op === "ur") {
    if (!isUuid(a ?? "")) return void (await toast("Nežinomas veiksmas."));
    const { data: rep } = await db.from("car_repairs").select("car_id").eq("id", a).in("company_id", scopes.map((s) => s.companyId)).maybeSingle();
    if (!rep) return void (await toast("Įrašas jau ištrintas."));
    const car = await getCar(db, scopes, rep.car_id);
    if (!car) return void (await toast("Neturite teisės."));
    await db.from("car_repairs").delete().eq("id", a).eq("company_id", car.company_id);
    const v = await cardView(db, car, "↩️ Įrašas atšauktas.");
    await toast("Atšaukta");
    return void (await edit(v.text, v.markup));
  }

  const car = await getCar(db, scopes, a ?? "");
  if (!car) return void (await toast("Automobilis nerastas."));
  const showCard = async (note?: string, undo?: { text: string; callback_data: string }[]) => {
    const v = await cardView(db, car, note, undo);
    await edit(v.text, v.markup);
  };
  const done = async (r: Result) => {
    await toast(r.ok ? "Išsaugota" : r.error.slice(0, 190));
    if (r.ok) await showCard(r.note, r.undo);
  };

  switch (op) {
    case "ac":
      await db.from("telegram_pending").delete().eq("chat_id", chatId);
      await toast("");
      return void (await showCard());
    case "ak":
      await setPending(db, chatId, "km", car.id);
      await toast("");
      return void (await sendMessage(chatId, `🛣 <b>${esc(car.name)}</b> ${esc(car.plate)}: dabar ${car.km.toLocaleString("lt-LT")} km.\nParašykite naują ridą (pvz. ${car.km + 100}).\n\n/atsaukti – nutraukti`));
    case "ar":
      await toast("");
      return void (await edit(`🔧 <b>${esc(car.name)}</b> ${esc(car.plate)}\nKokia tai išlaida?`, categoryKeyboard(car.id)));
    case "rc": {
      const cat = REPAIR_CATEGORIES[Number(b)];
      if (!cat) return void (await toast("Nežinoma kategorija."));
      await setPending(db, chatId, "repair", car.id, { category: cat.id });
      await toast("");
      return void (await sendMessage(chatId, `🔧 <b>${esc(cat.label)}</b> · ${esc(car.plate)}\nParašykite kainą ir aprašą, pvz.:\n<code>85 Stabdžių kaladėlės</code>\n\n/atsaukti – nutraukti`));
    }
    case "ao":
      return void (await done(await applyOil(db, car)));
    case "ad":
      await toast("");
      return void (await edit(`📅 <b>${esc(car.name)}</b> ${esc(car.plate)}\nKurį terminą keisti?`, dateMenuKeyboard(car.id)));
    case "df": {
      const f = dateField(b ?? "");
      if (!f) return void (await toast("Nežinomas terminas."));
      const cur = (car as unknown as Record<string, string | null>)[f.col];
      await toast("");
      return void (await edit(`📅 <b>${esc(f.label)}</b> · ${esc(car.plate)}\nDabar: ${cur ?? "nenurodyta"}`, dateActionKeyboard(car.id, f.code)));
    }
    case "dp": {
      const f = dateField(b ?? "");
      const months = Number(c);
      if (!f || ![6, 12, 24].includes(months)) return void (await toast("Nežinomas veiksmas."));
      const cur = (car as unknown as Record<string, string | null>)[f.col];
      const base = cur && cur > today ? cur : today;
      return void (await done(await applyDate(db, car, f.code, addMonthsKey(base, months))));
    }
    case "dq": {
      const f = dateField(b ?? "");
      if (!f) return void (await toast("Nežinomas terminas."));
      await setPending(db, chatId, "date", car.id, { field: f.code });
      await toast("");
      return void (await sendMessage(chatId, `📅 <b>${esc(f.label)}</b> · ${esc(car.plate)}\nParašykite datą, pvz. <code>2027-05-14</code>.\n\n/atsaukti – nutraukti`));
    }
    case "ah": {
      const { rows } = await loadRepairs(db, car, today.slice(0, 4));
      await toast("");
      return void (await sendMessage(chatId, historyText(car, rows)));
    }
    case "uo": {
      const old = Number(b);
      if (!Number.isInteger(old) || old < 0) return void (await toast("Nežinomas veiksmas."));
      await db.from("cars").update({ oil_last_km: old }).eq("id", car.id).eq("company_id", car.company_id);
      await toast("Atšaukta");
      return void (await showCard("↩️ Tepalų keitimas atšauktas."));
    }
    case "ud": {
      const f = dateField(b ?? "");
      const old = c === "-" ? null : c;
      if (!f || (old !== null && !parseDateInput(old ?? ""))) return void (await toast("Nežinomas veiksmas."));
      await db.from("cars").update({ [f.col]: old }).eq("id", car.id).eq("company_id", car.company_id);
      await toast("Atšaukta");
      return void (await showCard(`↩️ ${f.label}: grąžinta ${old ?? "tuščia"}.`));
    }
  }
}
