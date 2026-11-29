import type { SupabaseClient } from "@supabase/supabase-js";
import { EVENTS, type Channel, type EventType } from "./events";
import { notify, quietRetryAt } from "./notify";

type OutboxRow = {
  id: number; company_id: string; user_id: string; event_type: string;
  title: string; body: string; data: Record<string, unknown>; only_channels?: string[] | null;
};

/** Paima eilės įvykius (notification_outbox), išsiunčia kanalais ir pažymi apdorotais. */
export async function dispatchOutbox(supabase: SupabaseClient, limit = 50) {
  const { data, error } = await supabase.rpc("claim_notification_outbox", { p_limit: limit });
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as OutboxRow[];
  let ok = 0;
  let failed = 0;

  for (const row of rows) {
    try {
      if (!(row.event_type in EVENTS)) throw new Error(`Nežinomas įvykis: ${row.event_type}`);
      const log = await notify(supabase, {
        companyId: row.company_id,
        userId: row.user_id,
        event: row.event_type as EventType,
        payload: { title: row.title, body: row.body, data: row.data },
        onlyChannels: row.only_channels?.length ? (row.only_channels as Channel[]) : undefined,
      });
      // Tylos valandos: išorinius kanalus atidedame iki jų pabaigos (programos pranešimas jau išsiųstas).
      const deferred = log.filter((l) => l.status === "deferred").map((l) => l.channel);
      if (deferred.length) {
        const at = await quietRetryAt(supabase, row.user_id);
        const { error: qErr } = await supabase.from("notification_outbox").insert({
          company_id: row.company_id, user_id: row.user_id, event_type: row.event_type, title: row.title, body: row.body,
          data: row.data, not_before: at.toISOString(), only_channels: deferred,
        });
        if (qErr) throw new Error(qErr.message);
      }
      await supabase.from("notification_outbox")
        .update({ processed_at: new Date().toISOString(), last_error: null }).eq("id", row.id);
      ok++;
    } catch (e) {
      failed++;
      await supabase.from("notification_outbox")
        .update({ last_error: e instanceof Error ? e.message.slice(0, 500) : "klaida" }).eq("id", row.id);
    }
  }
  return { claimed: rows.length, ok, failed };
}
