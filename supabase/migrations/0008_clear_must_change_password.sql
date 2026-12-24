create or replace function public.clear_must_change_password()
returns void language sql security definer set search_path = public as $$
  update public.staff set must_change_password = false where id = auth.uid();
$$;
revoke all on function public.clear_must_change_password() from public, anon;
grant execute on function public.clear_must_change_password() to authenticated;
