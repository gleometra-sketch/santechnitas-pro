-- DarboRitmas · 0028 · Automobiliai: poliso numeriai (kasko, draudimas) ir išlaidų kategorijos
-- Išlaidų žurnalas (car_repairs) dabar apima ne tik remontus: kasko, draudimo, TA, kelių mokesčio, padangų ir kt. mokėjimus,
-- todėl galima sekti visų kainų istoriją.

alter table public.cars add column if not exists kasko_policy text check (kasko_policy is null or char_length(kasko_policy) <= 60);
alter table public.cars add column if not exists insurance_policy text check (insurance_policy is null or char_length(insurance_policy) <= 60);
grant insert (kasko_policy, insurance_policy) on public.cars to authenticated;
grant update (kasko_policy, insurance_policy) on public.cars to authenticated;

alter table public.car_repairs add column if not exists category text not null default 'repair'
  check (category in ('repair', 'service', 'tires', 'inspection', 'road_tax', 'insurance', 'kasko', 'other'));
grant insert (category) on public.car_repairs to authenticated;
grant update (category) on public.car_repairs to authenticated;
create index if not exists car_repairs_category_idx on public.car_repairs (car_id, category);

notify pgrst, 'reload schema';
