/**
 * Direktoriaus komandos Telegram'e: /siandien, /samatos, /sutartys, /medziagos, /islaidos.
 * Duomenys imami admin klientu, todėl kiekvienam prijungtam pokalbiui iš naujo tikrinama,
 * ar naudotojas vis dar aktyvus įmonės savininkas / administratorius.
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { carAlerts, type CarRow } from "@/lib/cars/logic";
import { monthKey, todayKey } from "@/lib/dates";
import { esc } from "./core";
import { AUTO_CALLBACK, handleAutoCallback } from "./auto";
import { DOC_CALLBACK, handleDocCallback } from "./docs";
import { answerCallbackQuery, editReplyMarkup, type InlineKeyboard } from "./api";
import {
  finish,
  formatDocuments,
  formatExpenses,
  formatMaterials,
  materialKeyboard,
  formatToday,
  type DocRow,
  type ExpenseRow,
  type MaterialLine,
  type TodayData,
} from "./reports";

type Db = ReturnType<typeof createAdminClient>;
export type ReportCommand = "siandien" | "samatos" | "sutartys" | "medziagos" | "islaidos";
export const REPORT_COMMANDS: readonly string[] = ["siandien", "samatos", "sutartys", "medziagos", "islaidos"];

const CAR_COLS =
  "id, name, plate, vin, driver_id, active, needs_km, km, km_date, oil_last_km, oil_interval_km, oil_warn_km, reminder_days, inspection_until, road_tax_until, insurance_until, kasko_until, kasko_policy, insurance_policy";

export type Scope = { companyId: string; companyName: string; userId: string };

/** Įmonės, kuriose šio pokalbio naudotojas dar yra aktyvus savininkas / administratorius. */
export async function adminScopes(db: Db, chatId: number): Promise<Scope[]> {
  const { data: links } = await db.from("telegram_links").select("user_id, company_id").eq("chat_id", chatId);
  if (!links || links.length === 0) return [];
  const out: Scope[] = [];
  for (const l of links) {
    const { data: m } = await db
      .from("company_members")
      .select("id")
      .eq("company_id", l.company_id)
      .eq("user_id", l.user_id)
      .eq("status", "active")
      .in("role", ["owner", "admin"])
      .maybeSingle();
    if (!m) continue;
    const { data: c } = await db.from("companies").select("name").eq("id", l.company_id).maybeSingle();
    out.push({ companyId: l.company_id, companyName: c?.name ?? "Įmonė", userId: l.user_id });
  }
  return out;
}

const nameOf = (p: { full_name: string | null; email?: string | null } | null | undefined) => p?.full_name || p?.email || "Darbuotojas";

async function profileMap(db: Db, ids: string[]) {
  const uniq = [...new Set(ids)].filter(Boolean);
  const map = new Map<string, string>();
  if (uniq.length === 0) return map;
  const { data } = await db.from("profiles").select("id, full_name, email").in("id", uniq);
  for (const p of data ?? []) map.set(p.id, nameOf(p));
  return map;
}

async function projectMap(db: Db, companyId: string, ids: (string | null)[]) {
  const uniq = [...new Set(ids.filter((x): x is string => !!x))];
  const map = new Map<string, string>();
  if (uniq.length === 0) return map;
  const { data } = await db.from("projects").select("id, name").eq("company_id", companyId).in("id", uniq);
  for (const p of data ?? []) map.set(p.id, p.name);
  return map;
}

async function loadToday(db: Db, companyId: string, now: Date): Promise<TodayData> {
  const today = todayKey(now);
  const [entries, tasks, cars, items, docs, workers] = await Promise.all([
    db.from("time_entries").select("id, user_id, project_id, started_at").eq("company_id", companyId).is("ended_at", null).limit(100),
    db.from("tasks").select("title, status, assigned_to, project_id").eq("company_id", companyId).eq("scheduled_date", today).limit(100),
    db.from("cars").select(CAR_COLS).eq("company_id", companyId).eq("active", true).limit(200),
    db.from("material_request_items").select("id", { count: "exact", head: true }).eq("company_id", companyId).eq("status", "needed"),
    db.from("documents").select("kind").eq("company_id", companyId).eq("status", "sent").limit(500),
    db.from("company_members").select("id", { count: "exact", head: true }).eq("company_id", companyId).eq("status", "active"),
  ]);
  const entryRows = entries.data ?? [];
  const taskRows = tasks.data ?? [];

  const openBreaks = entryRows.length
    ? ((await db.from("breaks").select("time_entry_id").eq("company_id", companyId).is("ended_at", null).in("time_entry_id", entryRows.map((e) => e.id))).data ?? [])
    : [];
  const onBreak = new Set(openBreaks.map((b) => b.time_entry_id));
  const people = await profileMap(db, [...entryRows.map((e) => e.user_id), ...taskRows.map((t) => t.assigned_to ?? "")]);
  const projects = await projectMap(db, companyId, [...entryRows.map((e) => e.project_id), ...taskRows.map((t) => t.project_id)]);

  const carAlertRows: TodayData["carAlerts"] = [];
  for (const c of (cars.data ?? []) as CarRow[]) {
    const bad = carAlerts(c, today).filter((a) => a.level !== "ok");
    if (bad.length) carAlertRows.push({ car: `${c.name} ${c.plate}`.trim(), texts: bad.map((a) => a.text), expired: bad.some((a) => a.level === "expired") });
  }
  carAlertRows.sort((a, b) => Number(b.expired) - Number(a.expired));

  const docRows = docs.data ?? [];
  return {
    working: entryRows.map((e) => ({
      name: people.get(e.user_id) ?? "Darbuotojas",
      since: e.started_at,
      project: e.project_id ? (projects.get(e.project_id) ?? null) : null,
      onBreak: onBreak.has(e.id),
    })),
    tasks: taskRows.map((t) => ({
      title: t.title,
      status: t.status,
      assignee: t.assigned_to ? (people.get(t.assigned_to) ?? null) : null,
      project: t.project_id ? (projects.get(t.project_id) ?? null) : null,
    })),
    carAlerts: carAlertRows,
    openMaterialItems: items.count ?? 0,
    waitingDocs: { estimates: docRows.filter((d) => d.kind === "estimate").length, contracts: docRows.filter((d) => d.kind === "contract").length },
    activeWorkers: Math.max(0, (workers.count ?? 0)),
  };
}

async function loadDocs(db: Db, companyId: string, kind: "estimate" | "contract", today: string): Promise<DocRow[]> {
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - 31 * 86_400_000).toISOString();
  const { data } = await db
    .from("documents")
    .select("number, title, status, client_name, total_gross, sent_at, responded_at, valid_until, created_at")
    .eq("company_id", companyId)
    .eq("kind", kind)
    .or(`status.in.(draft,sent),responded_at.gte.${since}`)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []).map((d) => ({
    number: d.number,
    title: d.title,
    status: d.status,
    client: d.client_name,
    total: Number(d.total_gross) || 0,
    sentAt: d.sent_at,
    respondedAt: d.responded_at,
    validUntil: d.valid_until,
  }));
}

async function loadMaterials(db: Db, companyId: string): Promise<MaterialLine[]> {
  const { data: items } = await db
    .from("material_request_items")
    .select("id, material_name, quantity, unit, created_at, request_id")
    .eq("company_id", companyId)
    .eq("status", "needed")
    .order("created_at", { ascending: true })
    .limit(300);
  const rows = items ?? [];
  if (rows.length === 0) return [];
  const { data: reqs } = await db
    .from("material_requests")
    .select("id, employee_id, project_id, comment")
    .eq("company_id", companyId)
    .in("id", [...new Set(rows.map((r) => r.request_id))]);
  const reqMap = new Map((reqs ?? []).map((r) => [r.id, r]));
  const people = await profileMap(db, (reqs ?? []).map((r) => r.employee_id));
  const projects = await projectMap(db, companyId, (reqs ?? []).map((r) => r.project_id));
  return rows.map((r) => {
    const q = reqMap.get(r.request_id);
    return {
      id: r.id,
      name: r.material_name,
      quantity: Number(r.quantity),
      unit: r.unit,
      project: q?.project_id ? (projects.get(q.project_id) ?? null) : null,
      requester: q ? (people.get(q.employee_id) ?? null) : null,
      createdAt: r.created_at,
      comment: q?.comment ?? null,
    };
  });
}

async function loadExpenses(db: Db, companyId: string, ym: string): Promise<{ rows: ExpenseRow[]; cars: Map<string, string> }> {
  const year = ym.slice(0, 4);
  const [{ data: reps }, { data: cars }] = await Promise.all([
    db.from("car_repairs").select("car_id, category, repaired_on, title, cost").eq("company_id", companyId).gte("repaired_on", `${year}-01-01`).lte("repaired_on", `${year}-12-31`).limit(2000),
    db.from("cars").select("id, name, plate").eq("company_id", companyId).limit(200),
  ]);
  return {
    rows: (reps ?? []).map((r) => ({ carId: r.car_id, category: r.category ?? "other", date: r.repaired_on, title: r.title, cost: Number(r.cost) || 0 })),
    cars: new Map((cars ?? []).map((c) => [c.id, `${c.name} ${c.plate}`.trim()])),
  };
}

/** Argumentas /islaidos: tuščias = šis mėnuo, arba YYYY-MM. */
export function parseMonthArg(arg: string, today: string): string | null {
  const a = arg.trim();
  if (!a) return monthKey(today);
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(a) ? a : null;
}

export type ReportMessage = { text: string; markup?: InlineKeyboard };

/** Grąžina paruoštą HTML žinutę (arba kelias – po vieną kiekvienai įmonei). */
export async function runReport(db: Db, chatId: number, cmd: ReportCommand, arg: string, now = new Date()): Promise<ReportMessage[]> {
  const scopes = await adminScopes(db, chatId);
  if (scopes.length === 0) return [{ text: "Šios komandos prieinamos tik įmonės savininkui ar administratoriui. Prijunkite Telegram programoje: <b>Valdymas → Telegram</b>." }];
  const today = todayKey(now);
  let ym = "";
  if (cmd === "islaidos") {
    const p = parseMonthArg(arg, today);
    if (!p) return [{ text: "Mėnesį nurodykite taip: /islaidos 2026-11" }];
    ym = p;
  }
  const out: ReportMessage[] = [];
  for (const s of scopes) {
    const head = scopes.length > 1 ? `🏢 <b>${esc(s.companyName)}</b>\n` : "";
    let body: string;
    let markup: InlineKeyboard | undefined;
    switch (cmd) {
      case "siandien":
        body = formatToday(await loadToday(db, s.companyId, now), now, today);
        break;
      case "samatos":
        body = formatDocuments("estimate", await loadDocs(db, s.companyId, "estimate", today), today, now);
        markup = { inline_keyboard: [[{ text: "📋 Atidaryti sąrašą (siųsti, atšaukti)", callback_data: "ql:e" }]] };
        break;
      case "sutartys":
        body = formatDocuments("contract", await loadDocs(db, s.companyId, "contract", today), today, now);
        markup = { inline_keyboard: [[{ text: "📋 Atidaryti sąrašą (siųsti, atšaukti)", callback_data: "ql:c" }]] };
        break;
      case "medziagos":
        {
          const lines = await loadMaterials(db, s.companyId);
          body = formatMaterials(lines, now);
          if (lines.length) markup = materialKeyboard(lines);
        }
        break;
      case "islaidos": {
        const { rows, cars } = await loadExpenses(db, s.companyId, ym);
        body = formatExpenses(rows, cars, ym);
        break;
      }
    }
    out.push({ text: finish(head + body), markup });
  }
  return out;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CallbackQuery = {
  id: string;
  data?: string;
  from?: { id: number };
  message?: { message_id: number; chat: { id: number; type: string }; reply_markup?: InlineKeyboard };
};

/** Mygtukas „✅ nupirkta“: atnaujina medžiagą ir pašalina paspaustą mygtuką. */
export async function handleCallback(db: Db, cq: CallbackQuery): Promise<void> {
  const chatId = cq.message?.chat.id;
  if (DOC_CALLBACK.test(cq.data ?? "")) return void (await handleDocCallback(db, cq));
  if (AUTO_CALLBACK.test(cq.data ?? "")) return void (await handleAutoCallback(db, cq));
  const m = /^mp:(.+)$/.exec(cq.data ?? "");
  if (!chatId || cq.message?.chat.type !== "private" || !m || !UUID.test(m[1])) return void (await answerCallbackQuery(cq.id, "Nežinomas veiksmas."));
  const scopes = await adminScopes(db, chatId);
  if (scopes.length === 0) return void (await answerCallbackQuery(cq.id, "Neturite teisės."));
  const { data, error } = await db
    .from("material_request_items")
    .update({ status: "purchased" })
    .eq("id", m[1])
    .eq("status", "needed")
    .in("company_id", scopes.map((s) => s.companyId))
    .select("material_name");
  if (error) {
    console.error("Telegram: nepavyko pažymėti nupirkta:", error.message);
    return void (await answerCallbackQuery(cq.id, "Nepavyko. Bandykite dar kartą."));
  }
  const done = (data ?? []).length > 0;
  await answerCallbackQuery(cq.id, done ? `✅ Nupirkta: ${data![0].material_name}` : "Jau pažymėta arba nerasta.");
  const kb = cq.message?.reply_markup?.inline_keyboard;
  if (kb) await editReplyMarkup(chatId, cq.message!.message_id, { inline_keyboard: kb.filter((row) => !row.some((b) => "callback_data" in b && b.callback_data === cq.data)) });
}
