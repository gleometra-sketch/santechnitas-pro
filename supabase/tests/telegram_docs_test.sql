-- DarboRitmas · 0030_telegram_documents.sql testai (siuntimas ir atšaukimas per botą)
\set ON_ERROR_STOP on
reset role;
create schema tt;
create function tt.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAIL: %', msg; end if; raise notice 'PASS: %', msg; end $$;
insert into auth.users (id, email, email_confirmed_at) values
  ('f7000000-0000-0000-0000-0000000000a1', 'tg-a@x.lt', now()),
  ('f7000000-0000-0000-0000-0000000000a2', 'tg-w@x.lt', now());
select set_config('request.jwt.claim.sub', 'f7000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
select public.create_company('Telegram dok firma') as cid \gset
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into public.company_members (company_id, user_id, email, role, status) values (:'cid', 'f7000000-0000-0000-0000-0000000000a2', 'tg-w@x.lt', 'worker', 'active');
-- sąmata sukuriama kaip administratorius
select set_config('request.jwt.claim.sub', 'f7000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
select public.save_document(null, jsonb_build_object('company_id', :'cid', 'kind', 'estimate', 'title', 'Vonia', 'client_name', 'Jonas'),
  '[{"description":"Darbas","quantity":2,"unit_price":50}]'::jsonb) as did \gset
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- 1. service_role (be sesijos) per apvalkalą išsiunčia sąmatą
set role service_role;
select public.tg_send_document(:'did', repeat('k', 40), 'f7000000-0000-0000-0000-0000000000a1') as tok \gset
reset role;
select tt.ok((select status from public.documents where id = :'did') = 'sent', 'tg_send_document pažymi išsiųstu');
select tt.ok(:'tok' = repeat('k', 40) and (select public_token from public.documents where id = :'did') = repeat('k', 40), 'grąžina ir išsaugo viešą kodą');
select tt.ok((select count(*) from public.document_events where document_id = :'did' and event = 'sent') = 1, 'įrašomas įvykis „sent“');

-- 2. neadministratorius negali
set role service_role;
do $$ begin
  begin
    perform public.tg_cancel_document((select id from public.documents limit 1), 'f7000000-0000-0000-0000-0000000000a2');
    raise exception 'FAIL: darbuotojas atšaukė';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS: darbuotojas negali atšaukti (%)', sqlerrm;
  end;
end $$;
reset role;

-- 3. administratorius atšaukia
set role service_role;
select public.tg_cancel_document(:'did', 'f7000000-0000-0000-0000-0000000000a1');
reset role;
select tt.ok((select status from public.documents where id = :'did') = 'cancelled', 'tg_cancel_document atšaukia');

-- 4. prieiga tik service_role
select tt.ok(not has_function_privilege('authenticated', 'public.tg_send_document(uuid,text,uuid)', 'execute')
         and not has_function_privilege('anon', 'public.tg_cancel_document(uuid,uuid)', 'execute')
         and has_function_privilege('service_role', 'public.tg_send_document(uuid,text,uuid)', 'execute'), 'tik service_role gali kviesti');
do $$ begin raise notice '==== TELEGRAM DOKUMENTŲ TESTAI PRAĖJO ===='; end $$;
