-- DarboRitmas · 0027 · Pranešimų eilė: atidėtas siuntimas (naudotojo „tylos valandos“)
-- Kai išoriniam kanalui (Telegram) siųsti negalima dėl tylos valandų, serveris įrašo naują eilės eilutę su
-- not_before (kada tylos valandos baigiasi) ir only_channels (kuriais kanalais siųsti). Programos pranešimas (inapp)
-- visada išsiunčiamas iškart.

alter table public.notification_outbox add column if not exists not_before timestamptz;
alter table public.notification_outbox add column if not exists only_channels text[];

create or replace function public.claim_notification_outbox(p_limit integer default 50)
returns setof public.notification_outbox
language sql security definer set search_path = public as $$
  update public.notification_outbox o
     set attempts = o.attempts + 1, claimed_at = now()
   where o.id in (
     select q.id from public.notification_outbox q
      where q.processed_at is null and q.attempts < 5
        and (q.not_before is null or q.not_before <= now())
        and (q.claimed_at is null or q.claimed_at < now() - interval '5 minutes')
      order by q.id
      limit greatest(1, least(coalesce(p_limit, 50), 200))
      for update skip locked)
  returning o.*
$$;

revoke execute on function public.claim_notification_outbox(integer) from public, anon, authenticated;
grant  execute on function public.claim_notification_outbox(integer) to service_role;
