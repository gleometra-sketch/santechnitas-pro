-- DarboRitmas · 0029 · Telegram dialogai: ko botas laukia iš pokalbio (rida, remonto kaina, data)
-- Vienas laukiantis veiksmas vienam pokalbiui, galioja 10 min. Pasiekiama tik per service_role (webhook'as).
create table public.telegram_pending (
  chat_id    bigint primary key,
  action     text not null check (action in ('km', 'repair', 'date')),
  car_id     uuid not null references public.cars (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table public.telegram_pending enable row level security;
revoke all on public.telegram_pending from anon, authenticated;
grant select, insert, update, delete on public.telegram_pending to service_role;

notify pgrst, 'reload schema';
