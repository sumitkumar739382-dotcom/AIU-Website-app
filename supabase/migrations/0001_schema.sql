-- Kashi Yuva Mahotsav 2027 — Supabase Schema, RLS, RPCs, Realtime & Storage

create extension if not exists "pgcrypto";

-- 1. Tables
create table if not exists public.venues (
  id text primary key,
  name text not null,
  schedule_name text,
  description text,
  capacity int,
  facilities text[] not null default '{}',
  live_status text not null default 'Open' check (live_status in ('Open', 'In Progress', 'Crowded', 'Closed')),
  coordinator_name text,
  maps_url text,
  how_to_reach text,
  directions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id text primary key,
  title text not null,
  hindi_name text,
  category text not null check (category in ('Music', 'Dance', 'Theatre', 'Literary', 'Fine Arts')),
  description text,
  rules text,
  judging_criteria text,
  max_participants int,
  max_accompanists int,
  max_total int,
  min_minutes int,
  max_minutes int,
  setup_minutes int,
  entries_per_university int,
  venue_coordinator_name text,
  venue_coordinator_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_slots (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events(id) on delete cascade,
  day int not null check (day between 1 and 10),
  start_time time,
  end_time time,
  venue_id text references public.venues(id) on delete set null,
  label text not null default '',
  position int not null default 0
);

create table if not exists public.contingents (
  id text primary key,
  university_name text not null,
  professor_name text,
  state text,
  position int not null,
  import_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.performances (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events(id) on delete cascade,
  slot_id uuid references public.event_slots(id) on delete set null,
  contingent_id text references public.contingents(id) on delete set null,
  university_name text not null,
  position int not null,
  day int,
  venue_id text references public.venues(id) on delete set null,
  start_time time,
  end_time time,
  status text not null default 'upcoming' check (status in ('upcoming', 'live', 'done')),
  notes text,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  unique (event_id, contingent_id)
);

create unique index if not exists performances_one_live_per_event
  on public.performances (event_id)
  where status = 'live';

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  type text not null default 'general' check (type in ('general', 'event', 'alert')),
  event_id text references public.events(id) on delete set null,
  pinned boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.festival_contacts (
  id text primary key,
  label text not null,
  phone text not null,
  position int not null default 0
);

create table if not exists public.highlights (
  id text primary key,
  title text not null,
  subtitle text,
  event_id text references public.events(id) on delete set null,
  position int not null default 0
);

create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  image_url text not null,
  day int not null check (day between 1 and 5),
  event_id text references public.events(id) on delete set null,
  caption text,
  position int not null default 0,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.app_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb
);

create table if not exists public.staff (
  id uuid primary key references auth.users(id) on delete cascade,
  user_id text not null unique,
  display_name text not null,
  role text not null check (role in ('official', 'organiser', 'developer', 'super_admin', 'volunteer')),
  venue_id text references public.venues(id) on delete set null,
  disabled boolean not null default false,
  must_change_password boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  check (role <> 'volunteer' or venue_id is not null)
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.imports (
  id uuid primary key default gen_random_uuid(),
  import_type text not null check (import_type in ('universities', 'participation')),
  file_name text not null,
  created_count int not null default 0,
  created_by uuid,
  created_at timestamptz not null default now()
);

-- 2. Enable RLS on EVERY table
alter table public.venues enable row level security;
alter table public.events enable row level security;
alter table public.event_slots enable row level security;
alter table public.contingents enable row level security;
alter table public.performances enable row level security;
alter table public.notices enable row level security;
alter table public.festival_contacts enable row level security;
alter table public.highlights enable row level security;
alter table public.gallery_images enable row level security;
alter table public.app_config enable row level security;
alter table public.staff enable row level security;
alter table public.audit_log enable row level security;
alter table public.imports enable row level security;

-- 3. Helper functions (SECURITY DEFINER, stable, locked search_path)
create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select s.role
  from public.staff s
  where s.id = auth.uid()
    and s.disabled = false
  limit 1;
$$;

create or replace function public.is_staff_with(roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = auth.uid()
      and s.disabled = false
      and s.role = any(roles)
  );
$$;

create or replace function public.current_staff_venue()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select s.venue_id
  from public.staff s
  where s.id = auth.uid()
    and s.disabled = false
  limit 1;
$$;

-- 4. Last-active-super-admin/developer safeguard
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

drop trigger if exists trg_guard_last_active_developer on public.staff;
create trigger trg_guard_last_active_developer
  before update or delete on public.staff
  for each row execute function public.guard_last_active_developer();

-- 5. RLS Policies
-- Public read tables
create policy "Public read venues" on public.venues for select to anon, authenticated using (true);
create policy "Public read events" on public.events for select to anon, authenticated using (true);
create policy "Public read event_slots" on public.event_slots for select to anon, authenticated using (true);
create policy "Public read contingents" on public.contingents for select to anon, authenticated using (true);
create policy "Public read performances" on public.performances for select to anon, authenticated using (true);
create policy "Public read notices" on public.notices for select to anon, authenticated using (true);
create policy "Public read festival_contacts" on public.festival_contacts for select to anon, authenticated using (true);
create policy "Public read highlights" on public.highlights for select to anon, authenticated using (true);
create policy "Public read gallery_images" on public.gallery_images for select to anon, authenticated using (true);
create policy "Public read app_config" on public.app_config for select to anon, authenticated using (true);

-- Organiser / Developer / Super Admin writes
create policy "Admin write venues" on public.venues for all to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));

create policy "Admin write events" on public.events for all to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));

create policy "Admin write event_slots" on public.event_slots for all to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));

create policy "Admin write contingents" on public.contingents for all to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));

create policy "Admin write performances" on public.performances for all to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));

create policy "Admin write gallery_images" on public.gallery_images for all to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));

create policy "Admin write imports" on public.imports for all to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));

-- Notices: official+ can insert; organiser+ can update/delete
create policy "Staff post notices" on public.notices for insert to authenticated
  with check (public.is_staff_with(array['official','organiser','developer','super_admin']));
create policy "Admin manage notices" on public.notices for update to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']))
  with check (public.is_staff_with(array['organiser','developer','super_admin']));
create policy "Admin delete notices" on public.notices for delete to authenticated
  using (public.is_staff_with(array['organiser','developer','super_admin']));

-- Developer-only tables
create policy "Developer write festival_contacts" on public.festival_contacts for all to authenticated
  using (public.is_staff_with(array['developer','super_admin']))
  with check (public.is_staff_with(array['developer','super_admin']));

create policy "Developer write app_config" on public.app_config for all to authenticated
  using (public.is_staff_with(array['developer','super_admin']))
  with check (public.is_staff_with(array['developer','super_admin']));

create policy "Staff read own row" on public.staff for select to authenticated
  using (id = auth.uid() or public.is_staff_with(array['developer','super_admin']));
create policy "Developer manage staff" on public.staff for all to authenticated
  using (public.is_staff_with(array['developer','super_admin']))
  with check (public.is_staff_with(array['developer','super_admin']));

create policy "Developer read audit_log" on public.audit_log for select to authenticated
  using (public.is_staff_with(array['developer','super_admin']));

-- 6. RPCs for Volunteers & Admins
create or replace function public.set_team_status(p_performance_id uuid, p_new_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_staff_venue text;
  v_event_id text;
  v_perf_venue text;
begin
  if p_new_status not in ('upcoming', 'live', 'done') then
    raise exception 'Invalid status: %', p_new_status;
  end if;

  select role, venue_id into v_role, v_staff_venue
  from public.staff
  where id = auth.uid() and disabled = false;

  if v_role is null then
    raise exception 'Permission denied';
  end if;

  select p.event_id, coalesce(p.venue_id, es.venue_id)
  into v_event_id, v_perf_venue
  from public.performances p
  left join public.event_slots es on es.id = p.slot_id
  where p.id = p_performance_id;

  if v_event_id is null then
    raise exception 'Performance not found';
  end if;

  if v_role = 'volunteer' and (v_staff_venue is null or v_perf_venue is distinct from v_staff_venue) then
    raise exception 'Permission denied: wrong venue';
  elsif v_role not in ('volunteer', 'organiser', 'developer', 'super_admin') then
    raise exception 'Permission denied';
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
  v_role text;
  v_staff_venue text;
  v_next_id uuid;
  v_next_venue text;
begin
  select role, venue_id into v_role, v_staff_venue
  from public.staff
  where id = auth.uid() and disabled = false;

  if v_role is null or v_role not in ('volunteer', 'organiser', 'developer', 'super_admin') then
    raise exception 'Permission denied';
  end if;

  select p.id, coalesce(p.venue_id, es.venue_id)
  into v_next_id, v_next_venue
  from public.performances p
  left join public.event_slots es on es.id = p.slot_id
  where p.event_id = p_event_id and p.status = 'upcoming'
  order by p.position asc
  limit 1;

  if v_next_id is null then
    return null;
  end if;

  if v_role = 'volunteer' and (v_staff_venue is null or v_next_venue is distinct from v_staff_venue) then
    raise exception 'Permission denied: wrong venue';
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
  if not public.is_staff_with(array['organiser', 'developer', 'super_admin']) then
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
  if not public.is_staff_with(array['organiser', 'developer', 'super_admin']) then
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

-- 7. Realtime publication
alter publication supabase_realtime add table public.performances;
alter publication supabase_realtime add table public.notices;
alter publication supabase_realtime add table public.venues;
alter publication supabase_realtime add table public.event_slots;
alter publication supabase_realtime add table public.gallery_images;
alter publication supabase_realtime add table public.app_config;

-- 8. Storage bucket & policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Public read gallery bucket" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'gallery');

create policy "Admin upload gallery bucket" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'gallery'
    and public.is_staff_with(array['organiser', 'developer', 'super_admin'])
  );

create policy "Admin update gallery bucket" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'gallery'
    and public.is_staff_with(array['organiser', 'developer', 'super_admin'])
  );

create policy "Admin delete gallery bucket" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'gallery'
    and public.is_staff_with(array['organiser', 'developer', 'super_admin'])
  );

-- 9. Public Data API Grants & Staff Auth Management RPCs
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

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
