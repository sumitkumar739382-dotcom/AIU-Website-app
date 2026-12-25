-- Migration 0011: Strict 4-role RBAC, Lost & Found (private bucket + Edge Function only), and Gallery storage policies
-- Roles:
--   super_admin    : full control; only role that manages accounts, deletes gallery, manages L&F items
--   organiser      : post notices; view all Lost & Found
--   tech_volunteer : upload gallery photos only
--   volunteer      : one shared account; view all Lost & Found only; no forced password change; only super_admin resets password

-- ---------------------------------------------------------------------------
-- 1. Migrate legacy roles (developer -> super_admin, official -> organiser)
--    and enforce new role + volunteer constraints on public.staff
-- ---------------------------------------------------------------------------

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.staff'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) ilike '%role%'
        or pg_get_constraintdef(oid) ilike '%venue_id%'
      )
  loop
    execute format('alter table public.staff drop constraint if exists %I', c.conname);
  end loop;
end $$;

update public.staff set role = 'super_admin' where role = 'developer';
update public.staff set role = 'organiser' where role = 'official';
update public.staff set must_change_password = false where role = 'volunteer';

alter table public.staff
  add constraint staff_role_check
  check (role in ('super_admin', 'organiser', 'tech_volunteer', 'volunteer'));

alter table public.staff
  add constraint staff_volunteer_no_forced_pw
  check (role <> 'volunteer' or must_change_password = false);

-- Enforce a single shared volunteer account
create unique index if not exists staff_single_volunteer
  on public.staff (role)
  where role = 'volunteer';

-- ---------------------------------------------------------------------------
-- 2. Update staff safeguard & lifecycle RPCs
-- ---------------------------------------------------------------------------

create or replace function public.guard_last_active_developer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  remaining int;
begin
  if (tg_op = 'DELETE' and old.role = 'super_admin' and old.disabled = false) or
     (tg_op = 'UPDATE' and old.role = 'super_admin' and old.disabled = false and (new.disabled = true or new.role <> 'super_admin')) then
    select count(*) into remaining
    from public.staff
    where role = 'super_admin' and disabled = false and id <> old.id;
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

-- Prevent the shared volunteer account from changing its own password directly via Auth API.
-- Only public.reset_staff_password (super_admin only) sets app.allow_volunteer_pw_reset = '1'.
create or replace function public.guard_volunteer_password_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_volunteer boolean;
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    select exists (
      select 1 from public.staff s where s.id = new.id and s.role = 'volunteer'
    ) into v_is_volunteer;

    if v_is_volunteer
       and coalesce(current_setting('app.allow_volunteer_pw_reset', true), '') <> '1'
       and session_user <> 'postgres' then
      raise exception 'Only a super_admin can change the shared volunteer account password';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_volunteer_password_update() from public, anon, authenticated;

do $$
begin
  drop trigger if exists trg_guard_volunteer_password_update on auth.users;
  create trigger trg_guard_volunteer_password_update
    before update of encrypted_password on auth.users
    for each row execute function public.guard_volunteer_password_update();
exception
  when insufficient_privilege then
    raise notice 'Skipped auth.users trigger due to insufficient privilege; enforce volunteer password policy via super_admin RPC.';
end $$;

-- clear_must_change_password: no-op for volunteer (volunteer never has forced password change)
create or replace function public.clear_must_change_password()
returns void
language sql
security definer
set search_path = public
as $$
  update public.staff
  set must_change_password = false
  where id = auth.uid()
    and role <> 'volunteer';
$$;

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
  v_must_change boolean;
begin
  if not public.is_staff_with(array['super_admin']) then
    raise exception 'Permission denied: only super_admin can create staff accounts';
  end if;

  if length(v_norm_id) < 2 or v_norm_id !~ '^[a-z0-9._-]+$' then
    raise exception 'Invalid username: use 2+ letters, numbers, dot, underscore, or hyphen';
  end if;

  if length(coalesce(p_password, '')) < 12 or p_password !~ '[A-Za-z]' or p_password !~ '[0-9]' then
    raise exception 'Password must be at least 12 characters and contain at least one letter and one digit';
  end if;

  if p_role not in ('super_admin', 'organiser', 'tech_volunteer', 'volunteer') then
    raise exception 'Invalid role';
  end if;

  if p_role = 'volunteer' and exists (select 1 from public.staff where role = 'volunteer') then
    raise exception 'Only one shared volunteer account is allowed';
  end if;

  v_email := v_norm_id || '@aiubhu.internal';
  if exists (select 1 from auth.users where email = v_email) or
     exists (select 1 from public.staff where user_id = v_norm_id) then
    raise exception 'Username already exists';
  end if;

  v_hash := extensions.crypt(p_password, extensions.gen_salt('bf'));
  v_must_change := false;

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
  values (v_uid, v_norm_id, coalesce(nullif(trim(p_display_name), ''), v_norm_id), p_role, false, v_must_change, auth.uid());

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
  v_role text;
  v_hash text;
begin
  if not public.is_staff_with(array['super_admin']) then
    raise exception 'Permission denied: only super_admin can reset staff passwords';
  end if;

  if p_staff_id is null then
    raise exception 'Target staff ID is required';
  end if;

  if p_staff_id = auth.uid() then
    raise exception 'Use Change Password to update your own password';
  end if;

  if length(coalesce(p_new_password, '')) < 12 or p_new_password !~ '[A-Za-z]' or p_new_password !~ '[0-9]' then
    raise exception 'Password must be at least 12 characters and contain at least one letter and one digit';
  end if;

  select user_id, role into v_user_id, v_role
  from public.staff
  where id = p_staff_id;

  if not found then
    raise exception 'Staff account not found';
  end if;

  v_hash := extensions.crypt(p_new_password, extensions.gen_salt('bf'));

  perform set_config('app.allow_volunteer_pw_reset', '1', true);

  update auth.users
  set encrypted_password = v_hash,
      updated_at = now()
  where id = p_staff_id;

  if not found then
    raise exception 'Auth user record not found';
  end if;

  delete from auth.refresh_tokens where user_id = p_staff_id::text;
  delete from auth.sessions where user_id = p_staff_id;

  -- Never force password change on the shared volunteer account
  update public.staff
  set must_change_password = (v_role <> 'volunteer')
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
  if not public.is_staff_with(array['super_admin']) then
    raise exception 'Permission denied: only super_admin can delete staff accounts';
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

  if v_role = 'super_admin' and v_disabled = false then
    select count(*) into v_remaining
    from public.staff
    where role = 'super_admin' and disabled = false and id <> p_staff_id;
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

-- Restrict stage/schedule RPCs to super_admin only
create or replace function public.set_team_status(p_performance_id uuid, p_new_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id text;
begin
  if p_new_status not in ('upcoming', 'live', 'done') then
    raise exception 'Invalid status: %', p_new_status;
  end if;

  if not public.is_staff_with(array['super_admin']) then
    raise exception 'Permission denied';
  end if;

  select event_id into v_event_id
  from public.performances
  where id = p_performance_id;

  if v_event_id is null then
    raise exception 'Performance not found';
  end if;

  if p_new_status = 'live' then
    update public.performances
    set status = 'done', updated_by = auth.uid(), updated_at = now()
    where event_id = v_event_id and status = 'live' and id <> p_performance_id;
  end if;

  update public.performances
  set status = p_new_status, updated_by = auth.uid(), updated_at = now()
  where id = p_performance_id;

  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'set_team_status', p_performance_id::text, jsonb_build_object('status', p_new_status));
end;
$$;

create or replace function public.start_next_team(p_event_id text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next_id uuid;
begin
  if not public.is_staff_with(array['super_admin']) then
    raise exception 'Permission denied';
  end if;

  select id into v_next_id
  from public.performances
  where event_id = p_event_id and status = 'upcoming'
  order by position asc
  limit 1;

  if v_next_id is null then
    return null;
  end if;

  update public.performances
  set status = 'done', updated_by = auth.uid(), updated_at = now()
  where event_id = p_event_id and status = 'live';

  update public.performances
  set status = 'live', updated_by = auth.uid(), updated_at = now()
  where id = v_next_id;

  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'start_next_team', p_event_id, jsonb_build_object('next_performance_id', v_next_id));

  return v_next_id;
end;
$$;

create or replace function public.reorder_performances(p_event_id text, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  i int;
begin
  if not public.is_staff_with(array['super_admin']) then
    raise exception 'Permission denied';
  end if;
  for i in 1..coalesce(array_length(p_ids, 1), 0) loop
    update public.performances
    set position = i, updated_by = auth.uid(), updated_at = now()
    where id = p_ids[i] and event_id = p_event_id;
  end loop;
  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'reorder_performances', p_event_id, jsonb_build_object('count', coalesce(array_length(p_ids, 1), 0)));
end;
$$;

create or replace function public.reorder_slots(p_venue_id text, p_day int, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  i int;
begin
  if not public.is_staff_with(array['super_admin']) then
    raise exception 'Permission denied';
  end if;
  for i in 1..coalesce(array_length(p_ids, 1), 0) loop
    update public.event_slots
    set position = i
    where id = p_ids[i] and venue_id = p_venue_id and day = p_day;
  end loop;
  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'reorder_slots', p_venue_id, jsonb_build_object('day', p_day, 'count', coalesce(array_length(p_ids, 1), 0)));
end;
$$;

-- Re-lock function execution grants
revoke all on function public.clear_must_change_password() from public, anon;
grant execute on function public.clear_must_change_password() to authenticated;
revoke all on function public.create_staff_account(text, text, text, text) from public, anon;
grant execute on function public.create_staff_account(text, text, text, text) to authenticated;
revoke all on function public.reset_staff_password(uuid, text) from public, anon;
grant execute on function public.reset_staff_password(uuid, text) to authenticated;
revoke all on function public.delete_staff_account(uuid) from public, anon;
grant execute on function public.delete_staff_account(uuid) to authenticated;
revoke all on function public.set_team_status(uuid, text) from public, anon;
grant execute on function public.set_team_status(uuid, text) to authenticated;
revoke all on function public.start_next_team(text) from public, anon;
grant execute on function public.start_next_team(text) to authenticated;
revoke all on function public.reorder_performances(text, uuid[]) from public, anon;
grant execute on function public.reorder_performances(text, uuid[]) to authenticated;
revoke all on function public.reorder_slots(text, int, uuid[]) from public, anon;
grant execute on function public.reorder_slots(text, int, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Tighten RLS on all existing tables
-- ---------------------------------------------------------------------------

-- Super admin only write tables
drop policy if exists "Admin write venues" on public.venues;
create policy "Super admin write venues" on public.venues for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Admin write events" on public.events;
create policy "Super admin write events" on public.events for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Admin write event_slots" on public.event_slots;
create policy "Super admin write event_slots" on public.event_slots for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Admin write contingents" on public.contingents;
create policy "Super admin write contingents" on public.contingents for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Admin write performances" on public.performances;
create policy "Super admin write performances" on public.performances for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Admin write highlights" on public.highlights;
create policy "Super admin write highlights" on public.highlights for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Admin write imports" on public.imports;
create policy "Super admin write imports" on public.imports for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Developer write festival_contacts" on public.festival_contacts;
create policy "Super admin write festival_contacts" on public.festival_contacts for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Developer write app_config" on public.app_config;
create policy "Super admin write app_config" on public.app_config for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

-- Staff & audit_log: super_admin only (staff may read own row)
drop policy if exists "Staff read own row" on public.staff;
create policy "Staff read own row" on public.staff for select to authenticated
  using (id = auth.uid() or public.is_staff_with(array['super_admin']));

drop policy if exists "Developer manage staff" on public.staff;
create policy "Super admin manage staff" on public.staff for all to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Developer read audit_log" on public.audit_log;
create policy "Super admin read audit_log" on public.audit_log for select to authenticated
  using (public.is_staff_with(array['super_admin']));

-- Notices: organiser + super_admin can INSERT; only super_admin can UPDATE/DELETE
drop policy if exists "Staff post notices" on public.notices;
create policy "Staff post notices" on public.notices for insert to authenticated
  with check (public.is_staff_with(array['organiser', 'super_admin']));

drop policy if exists "Admin manage notices" on public.notices;
create policy "Super admin update notices" on public.notices for update to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

drop policy if exists "Admin delete notices" on public.notices;
create policy "Super admin delete notices" on public.notices for delete to authenticated
  using (public.is_staff_with(array['super_admin']));

-- Gallery images: public SELECT; tech_volunteer + super_admin INSERT; super_admin UPDATE/DELETE only
drop policy if exists "Admin write gallery_images" on public.gallery_images;
drop policy if exists "Staff insert gallery_images" on public.gallery_images;
drop policy if exists "Super admin update gallery_images" on public.gallery_images;
drop policy if exists "Super admin delete gallery_images" on public.gallery_images;

create policy "Staff insert gallery_images" on public.gallery_images for insert to authenticated
  with check (public.is_staff_with(array['tech_volunteer', 'super_admin']));

create policy "Super admin update gallery_images" on public.gallery_images for update to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

create policy "Super admin delete gallery_images" on public.gallery_images for delete to authenticated
  using (public.is_staff_with(array['super_admin']));

-- ---------------------------------------------------------------------------
-- 4. Gallery storage bucket policies (upload: tech_volunteer + super_admin; delete: super_admin only)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public read gallery bucket" on storage.objects;
drop policy if exists "Admin upload gallery bucket" on storage.objects;
drop policy if exists "Admin update gallery bucket" on storage.objects;
drop policy if exists "Admin delete gallery bucket" on storage.objects;

create policy "Public read gallery bucket" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'gallery');

create policy "Staff upload gallery bucket" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'gallery'
    and public.is_staff_with(array['tech_volunteer', 'super_admin'])
  );

create policy "Super admin update gallery bucket" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'gallery'
    and public.is_staff_with(array['super_admin'])
  )
  with check (
    bucket_id = 'gallery'
    and public.is_staff_with(array['super_admin'])
  );

create policy "Super admin delete gallery bucket" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'gallery'
    and public.is_staff_with(array['super_admin'])
  );

-- ---------------------------------------------------------------------------
-- 5. Lost & Found table, rate-limit table, private bucket & RLS
--    No direct anonymous or authenticated inserts/uploads; submissions go
--    exclusively through the submit-lost-found Edge Function (service_role).
-- ---------------------------------------------------------------------------

create table if not exists public.lost_found_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('lost', 'found')),
  item text not null default '',
  description text not null check (length(btrim(description)) between 1 and 500),
  place text not null check (length(btrim(place)) between 1 and 160),
  item_date date,
  reporter_name text,
  reporter_phone text,
  photo_path text,
  status text not null default 'open' check (status in ('open', 'returned', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint lost_found_lost_required_fields check (
    kind <> 'lost' or (
      length(btrim(item)) between 1 and 120
      and item_date is not null
      and length(btrim(coalesce(reporter_name, ''))) between 1 and 80
      and length(btrim(coalesce(reporter_phone, ''))) between 6 and 24
    )
  ),
  constraint lost_found_found_photo_required check (
    kind <> 'found' or length(btrim(coalesce(photo_path, ''))) > 0
  )
);

create index if not exists lost_found_items_kind_status_created_idx
  on public.lost_found_items (kind, status, created_at desc);

alter table public.lost_found_items enable row level security;

-- Least-privilege table grants: anon has NO access; authenticated cannot INSERT directly
revoke all on table public.lost_found_items from public, anon;
revoke insert on table public.lost_found_items from authenticated;
grant select, update, delete on table public.lost_found_items to authenticated;
grant all on table public.lost_found_items to service_role;

drop policy if exists "Staff read lost_found_items" on public.lost_found_items;
drop policy if exists "Super admin update lost_found_items" on public.lost_found_items;
drop policy if exists "Super admin delete lost_found_items" on public.lost_found_items;

create policy "Staff read lost_found_items" on public.lost_found_items
  for select to authenticated
  using (public.is_staff_with(array['volunteer', 'organiser', 'super_admin']));

create policy "Super admin update lost_found_items" on public.lost_found_items
  for update to authenticated
  using (public.is_staff_with(array['super_admin']))
  with check (public.is_staff_with(array['super_admin']));

create policy "Super admin delete lost_found_items" on public.lost_found_items
  for delete to authenticated
  using (public.is_staff_with(array['super_admin']));

-- Rate-limit log (service_role only — Edge Function)
create table if not exists public.lost_found_rate_limits (
  id bigserial primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists lost_found_rate_limits_ip_created_idx
  on public.lost_found_rate_limits (ip_hash, created_at desc);

alter table public.lost_found_rate_limits enable row level security;

revoke all on table public.lost_found_rate_limits from public, anon, authenticated;
grant all on table public.lost_found_rate_limits to service_role;
grant usage, select on sequence public.lost_found_rate_limits_id_seq to service_role;

-- Private storage bucket for Lost & Found photos (signed URLs only; zero anon policies)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lost-found', 'lost-found', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Staff read lost-found bucket" on storage.objects;
drop policy if exists "Super admin delete lost-found bucket" on storage.objects;

create policy "Staff read lost-found bucket" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lost-found'
    and public.is_staff_with(array['volunteer', 'organiser', 'super_admin'])
  );

create policy "Super admin delete lost-found bucket" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'lost-found'
    and public.is_staff_with(array['super_admin'])
  );

-- Defense-in-depth: ensure anon has no access to internal tables
revoke all on table public.staff from anon;
revoke all on table public.audit_log from anon;
revoke all on table public.imports from anon;
