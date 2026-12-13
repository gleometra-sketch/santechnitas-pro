-- DarboRitmas · 0030 · Sąmatų ir sutarčių siuntimas bei atšaukimas per Telegram botą
-- Botas dirba su service_role (be naudotojo sesijos), o send_document / cancel_document tikrina auth.uid().
-- Šios apvalkalo funkcijos nustato to administratoriaus tapatybę tik šios operacijos metu, todėl visos
-- esamos patikros (administratoriaus teisė, įmonės prieiga, dokumento būsena) lieka tos pačios.
create function public.tg_send_document(p_id uuid, p_token text, p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  return public.send_document(p_id, p_token);
end $$;

create function public.tg_cancel_document(p_id uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform public.cancel_document(p_id);
end $$;

revoke execute on function public.tg_send_document(uuid, text, uuid), public.tg_cancel_document(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.tg_send_document(uuid, text, uuid), public.tg_cancel_document(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
