-- Migration 0002: Public Data API Grants, Last-Super-Admin Guard, and Staff Auth RPCs

-- 1. Schema & table privileges for Data API (enforced by RLS on every table)
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- 2. Protect last active super_admin OR developer from deletion/demotion/disable
create or replace function public.guard_last_active_developer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  remaining int;
begin
  if (tg_op = 'DELETE' and old.role in ('developer', 'super_admin') and old.disabled = false) or
     (tg_op = 'UPDATE' and old.role in ('developer', 'super_admin') and old.disabled = false and (new.disabled = true or new.role not in ('developer', 'super_admin'))) then
    select count(*) into remaining
    from public.staff
    where role in ('developer', 'super_admin') and disabled = false and id <> old.id;
    if remaining = 0 then
      raise exception 'Cannot disable, demote, or delete the last active super admin';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- 3. Staff Lifecycle RPCs (create, reset password, delete from auth.users + public.staff)
create or replace function public.create_staff_account(
  p_user_id text,
  p_display_name text,
  p_password text,
  p_role text default 'organiser'
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_norm_id text := lower(trim(p_user_id));
  v_email text;
  v_uid uuid := gen_random_uuid();
  v_hash text;
begin
  if not public.is_staff_with(array['super_admin', 'developer']) then
    raise exception 'Permission denied: only super_admin or developer can create staff accounts';
  end if;

  if length(v_norm_id) < 2 or v_norm_id !~ '^[a-z0-9._-]+$' then
    raise exception 'Invalid username: use 2+ letters, numbers, dot, underscore, or hyphen';
  end if;

  if length(coalesce(p_password, '')) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;

  if p_role not in ('official', 'organiser', 'developer', 'super_admin') then
    raise exception 'Invalid role';
  end if;

  v_email := v_norm_id || '@aiubhu.internal';
  if exists (select 1 from auth.users where email = v_email) or
     exists (select 1 from public.staff where user_id = v_norm_id) then
    raise exception 'Username already exists';
  end if;

  v_hash := extensions.crypt(p_password, extensions.gen_salt('bf'));

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
    v_email, v_hash, now(),
    jsonb_build_object('provider', 'email', 'providers', array['email'], 'role', p_role),
    jsonb_build_object('user_id', v_norm_id, 'display_name', trim(p_display_name)),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_uid,
    jsonb_build_object('sub', v_uid::text, 'email', v_email),
    'email', v_uid::text, now(), now(), now()
  );

  insert into public.staff (id, user_id, display_name, role, disabled, must_change_password, created_by)
  values (v_uid, v_norm_id, coalesce(nullif(trim(p_display_name), ''), v_norm_id), p_role, false, false, auth.uid());

  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'create_staff_account', v_uid::text, jsonb_build_object('user_id', v_norm_id, 'role', p_role));

  return v_uid;
end;
$$;

create or replace function public.reset_staff_password(
  p_staff_id uuid,
  p_new_password text
)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_user_id text;
  v_hash text;
begin
  if not public.is_staff_with(array['super_admin', 'developer']) then
    raise exception 'Permission denied: only super_admin or developer can reset staff passwords';
  end if;

  if p_staff_id is null then
    raise exception 'Target staff ID is required';
  end if;

  if p_staff_id = auth.uid() then
    raise exception 'Use Change Password to update your own password';
  end if;

  if length(coalesce(p_new_password, '')) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;

  select user_id into v_user_id
  from public.staff
  where id = p_staff_id;

  if not found then
    raise exception 'Staff account not found';
  end if;

  v_hash := extensions.crypt(p_new_password, extensions.gen_salt('bf'));

  update auth.users
  set encrypted_password = v_hash,
      updated_at = now()
  where id = p_staff_id;

  if not found then
    raise exception 'Auth user record not found';
  end if;

  delete from auth.refresh_tokens where user_id = p_staff_id::text;
  delete from auth.sessions where user_id = p_staff_id;

  update public.staff
  set must_change_password = true
  where id = p_staff_id;

  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'reset_staff_password', p_staff_id::text, jsonb_build_object('user_id', v_user_id));
end;
$$;

create or replace function public.delete_staff_account(
  p_staff_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id text;
  v_role text;
  v_disabled boolean;
  v_remaining int;
begin
  if not public.is_staff_with(array['super_admin', 'developer']) then
    raise exception 'Permission denied: only super_admin or developer can delete staff accounts';
  end if;

  if p_staff_id is null then
    raise exception 'Target staff ID is required';
  end if;

  if p_staff_id = auth.uid() then
    raise exception 'Cannot delete your own active super admin account';
  end if;

  select user_id, role, disabled
  into v_user_id, v_role, v_disabled
  from public.staff
  where id = p_staff_id;

  if not found then
    raise exception 'Staff account not found';
  end if;

  if v_role in ('developer', 'super_admin') and v_disabled = false then
    select count(*) into v_remaining
    from public.staff
    where role in ('developer', 'super_admin') and disabled = false and id <> p_staff_id;
    if v_remaining = 0 then
      raise exception 'Cannot delete the last active super admin';
    end if;
  end if;

  delete from auth.refresh_tokens where user_id = p_staff_id::text;
  delete from auth.sessions where user_id = p_staff_id;
  delete from auth.users where id = p_staff_id;

  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'delete_staff_account', p_staff_id::text, jsonb_build_object('user_id', v_user_id, 'role', v_role));
end;
$$;

-- 4. Lock down SECURITY DEFINER function execution from anon
revoke all on function public.guard_last_active_developer() from public, anon, authenticated;

revoke all on function public.current_staff_role() from public, anon;
grant execute on function public.current_staff_role() to authenticated;

revoke all on function public.current_staff_venue() from public, anon;
grant execute on function public.current_staff_venue() to authenticated;

revoke all on function public.is_staff_with(text[]) from public, anon;
grant execute on function public.is_staff_with(text[]) to authenticated;

revoke all on function public.set_team_status(uuid, text) from public, anon;
grant execute on function public.set_team_status(uuid, text) to authenticated;

revoke all on function public.start_next_team(text) from public, anon;
grant execute on function public.start_next_team(text) to authenticated;

revoke all on function public.reorder_performances(text, uuid[]) from public, anon;
grant execute on function public.reorder_performances(text, uuid[]) to authenticated;

revoke all on function public.reorder_slots(text, int, uuid[]) from public, anon;
grant execute on function public.reorder_slots(text, int, uuid[]) to authenticated;

revoke all on function public.create_staff_account(text, text, text, text) from public, anon;
grant execute on function public.create_staff_account(text, text, text, text) to authenticated;

revoke all on function public.reset_staff_password(uuid, text) from public, anon;
grant execute on function public.reset_staff_password(uuid, text) to authenticated;

revoke all on function public.delete_staff_account(uuid) from public, anon;
grant execute on function public.delete_staff_account(uuid) to authenticated;
