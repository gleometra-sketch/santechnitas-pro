-- DarboRitmas · 0026 · Automobiliai: kasko terminas ir remonto istorija su kainomis.
-- Kasko – atskiras terminas (ne tas pats kas privalomasis draudimas) su priminimais kaip TA / kelių mokesčiui.
-- Remontai: administratorius tvarko, vairuotojas mato savo automobilio įrašus.

-- ---------------------------------------------------------------- kasko
alter table public.cars add column if not exists kasko_until date;
grant insert (kasko_until) on public.cars to authenticated;
grant update (kasko_until) on public.cars to authenticated;

-- ---------------------------------------------------------------- remontai
create table public.car_repairs (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null,
  car_id      uuid not null,
  repaired_on date not null default public.vilnius_date(now()),
  km          integer check (km is null or km >= 0),
  title       text not null check (char_length(btrim(title)) between 1 and 200),   -- kas padaryta
  vendor      text check (char_length(vendor) <= 160),                             -- servisas / kas taisė
  notes       text check (char_length(notes) <= 2000),
  cost        numeric(12, 2) not null default 0 check (cost >= 0 and cost <= 100000000),  -- kaina eurais (su PVM)
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  foreign key (car_id, company_id) references public.cars (id, company_id) on delete cascade
);
create index car_repairs_car_idx on public.car_repairs (car_id, repaired_on desc);
create index car_repairs_company_idx on public.car_repairs (company_id, repaired_on desc);

alter table public.car_repairs enable row level security;

create policy car_repairs_select on public.car_repairs for select to authenticated
  using (
    public.is_company_admin(company_id)
    or (public.is_company_member(company_id)
        and exists (select 1 from public.cars c where c.id = car_repairs.car_id and c.driver_id = auth.uid()))
  );
create policy car_repairs_insert on public.car_repairs for insert to authenticated
  with check (public.is_company_admin(company_id) and public.company_has_access(company_id));
create policy car_repairs_update on public.car_repairs for update to authenticated
  using (public.is_company_admin(company_id))
  with check (public.is_company_admin(company_id) and public.company_has_access(company_id));
create policy car_repairs_delete on public.car_repairs for delete to authenticated
  using (public.is_company_admin(company_id) and public.company_has_access(company_id));

revoke all on public.car_repairs from anon, authenticated;
grant select, delete on public.car_repairs to authenticated;
grant insert (company_id, car_id, repaired_on, km, title, vendor, notes, cost, created_by) on public.car_repairs to authenticated;
grant update (repaired_on, km, title, vendor, notes, cost) on public.car_repairs to authenticated;

-- ---------------------------------------------------------------- priminimai: pridedamas kasko
create or replace function public.car_reminders_run() returns integer
language plpgsql security definer set search_path = public as $$
declare
  c public.cars; today date := public.vilnius_date(now()); sent integer := 0;
  d record; left_days integer; bucket integer; oil_left integer; period integer;
begin
  for c in select * from public.cars k where public.company_has_access(k.company_id) loop
    -- terminai: TA, kelių mokestis, draudimas, kasko (lieka aktyvūs ir neaktyviam automobiliui)
    for d in
      select * from (values ('inspection', 'Techninė apžiūra', c.inspection_until),
                            ('road_tax',   'Kelių mokestis',   c.road_tax_until),
                            ('insurance',  'Draudimas',        c.insurance_until),
                            ('kasko',      'Kasko',            c.kasko_until)) as t(kind, lbl, due)
       where due is not null
    loop
      left_days := d.due - today;
      bucket := case when left_days < 0 then -1 when left_days <= 7 then 7 when left_days <= 14 then 14 when left_days <= 30 then 30 end;
      if bucket is not null then
        if public.car_notify(c, d.kind || ':' || d.due || ':' || bucket, 'car_deadline',
             c.name || ' (' || c.plate || '): ' || d.lbl,
             case when left_days < 0 then 'Pasibaigė prieš ' || (-left_days) || ' d.' else 'Liko ' || left_days || ' d.' end,
             true) then sent := sent + 1; end if;
      end if;
    end loop;

    if c.active then
      if c.needs_km then
        if public.car_notify(c, 'kmneed:' || to_char(today, 'IYYY-IW'), 'car_km', c.name || ' (' || c.plate || ')',
             'Įveskite kilometražo rodmenį.', false) then sent := sent + 1; end if;
      elsif c.km_date is null or today - c.km_date >= c.reminder_days then
        period := case when c.km_date is null then 0 else (today - c.km_date) / c.reminder_days end;
        if public.car_notify(c, 'km:' || coalesce(c.km_date::text, 'none') || ':' || period, 'car_km',
             c.name || ' (' || c.plate || ')', 'Laikas įvesti kilometražą.', false) then sent := sent + 1; end if;
      end if;

      oil_left := c.oil_last_km + c.oil_interval_km - c.km;
      if oil_left <= c.oil_warn_km then
        if public.car_notify(c, 'oil:' || c.oil_last_km || ':' || case when oil_left < 0 then 'over' else 'warn' end, 'car_oil',
             c.name || ' (' || c.plate || '): tepalai',
             case when oil_left < 0 then 'Tepalų keitimas pavėluotas ' || (-oil_left) || ' km.' else 'Iki tepalų keitimo liko ' || oil_left || ' km.' end,
             true) then sent := sent + 1; end if;
      end if;
    end if;
  end loop;
  return sent;
end $$;

revoke execute on function public.car_reminders_run() from public, anon, authenticated;
grant  execute on function public.car_reminders_run() to service_role;

notify pgrst, 'reload schema';
