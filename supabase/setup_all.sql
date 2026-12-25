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
  category text not null check (category in ('Music', 'Dance', 'Theatre', 'Literary', 'Fine Arts', 'Miscellaneous')),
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

  if length(coalesce(p_password, '')) < 12 or p_password !~ '[A-Za-z]' or p_password !~ '[0-9]' then
    raise exception 'Password must be at least 12 characters and contain at least one letter and one digit';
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

  if length(coalesce(p_new_password, '')) < 12 or p_new_password !~ '[A-Za-z]' or p_new_password !~ '[0-9]' then
    raise exception 'Password must be at least 12 characters and contain at least one letter and one digit';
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


-- Generated from official_fest_data.json

insert into public.venues (id, name, description, live_status, coordinator_name, maps_url, how_to_reach) values ('swatantrata_bhawan', 'Swatantrata Bhawan', null, 'Open', 'Prof. Seema Tiwari', 'https://maps.app.goo.gl/JBTq7K3Bby4drHuF7', null) on conflict (id) do update set name = excluded.name, coordinator_name = excluded.coordinator_name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, coordinator_name, maps_url, how_to_reach) values ('pt_onkar_nath_thakur_prekshagrih', 'Pt. Onkar Nath Thakur Prekshagrih', null, 'Open', 'Prof. Sangeeta Pandit', 'https://maps.app.goo.gl/LQ7FUaxK7xqzuaVE7', null) on conflict (id) do update set name = excluded.name, coordinator_name = excluded.coordinator_name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, coordinator_name, maps_url, how_to_reach) values ('faculty_lounge_faculty_of_law', 'Faculty Lounge, Faculty of Law', null, 'Open', 'Prof. Krishna Nand Singh', 'https://maps.app.goo.gl/oyfynVaCKB89rKfJ8', null) on conflict (id) do update set name = excluded.name, coordinator_name = excluded.coordinator_name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, coordinator_name, maps_url, how_to_reach) values ('faculty_of_visual_arts', 'Faculty of Visual Arts', null, 'Open', 'Prof. Jasminder Kaur', 'https://maps.app.goo.gl/JTPGZovuwxSJW9Ad7', null) on conflict (id) do update set name = excluded.name, coordinator_name = excluded.coordinator_name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, coordinator_name, maps_url, how_to_reach) values ('k_n_udupa_auditorium', 'K N Udupa Auditorium', null, 'Open', null, 'https://maps.app.goo.gl/MXY7k2Uk7DqcmHtp6', null) on conflict (id) do update set name = excluded.name, coordinator_name = excluded.coordinator_name, maps_url = excluded.maps_url;

insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-classical-vocal', 'Classical Vocal Solo (Hindustani/Karnatak)', null, 'Music', null, '• Either Hindustani or Carnatic style
• Accompaniment must be live; recorded music not permitted.
• Cinema songs not allowed
• Choose Raga and composition with care', '• Taal
• Selection of Raga
• Elaboration of Raga
• Composition
• Alap
• Taan
• Layakari
• Overall impression', 1, 3, 4, 8, 10, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-classical-percussion', 'Classical Instrumental Solo (Percussion - Tal Vadya)', null, 'Music', null, '• Either Hindustani or Carnatic style
• Accompaniment must be live; recorded music not permitted.
• Bring your own instruments', '• Taal
• Selection of Raga
• Composition
• Kayada
• Rela
• Tukda
• Layakari
• Overall impression', 1, 3, 4, 8, 10, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-classical-non-percussion', 'Classical Instrumental Solo (Non-Percussion - Swar Vadya)', null, 'Music', null, '• Either Hindustani or Carnatic style
• Accompaniment must be live; recorded music not permitted.
• Bring your own instruments; Casio not allowed
• Western-origin instruments adopted into the Indian Raga system are allowed', '• Swara
• Taal
• Selection of Raga
• Elaboration of Raga
• Alap
• Taan
• Layakari
• Composition
• Overall impression', 1, 3, 4, 8, 10, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-light-vocal', 'Light Vocal (Indian)', null, 'Music', null, '• Accompaniment must be live; recorded music not permitted.
• Only non-film songs: Geet, Ghazal, Bhajan, Shabad, Abhangas', '• Swara
• Taal
• Selection of Raga
• Selection of song
• Aesthetics
• Pronunciation
• Expression
• Composition
• Overall impression', 1, 3, 4, 4, 6, 3, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-western-vocal', 'Western Vocal Solo', null, 'Music', null, '• Accompaniment must be live; recorded music, musical patches or keyboard presets not allowed
• Song must be in English', '• Vocal Technique (Pitch, Support, Tone)
• Accuracy (Rhythm, Melody, Lyrics)
• Interpretation (Dynamics, Style, Emotion)
• Stage Presence (Confidence, Connection, Posture)
• Overall Impact', 1, 3, 4, 4, 6, 3, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-group-song-indian', 'Group Song (Indian)', null, 'Music', null, '• Up to six singers
• Each team presents two songs: one patriotic and one folk
• Songs from Indian music, any regional language
• Film songs not permitted
• Accompaniment must be live; recorded music, patches or keyboard presets not allowed', '• Song Selection (Relevance & Difficulty)
• Vocal Harmony & Sur
• Taal, Theka & Coordination
• Pronunciation & Diction
• Overall Impact
• No marks for makeup, costumes or stage actions', 6, 5, 11, 8, 10, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-group-song-western', 'Group Song (Western)', null, 'Music', null, '• Maximum six singers
• Songs must be in English
• Accompaniment must be live; recorded music, patches or keyboard presets not allowed', '• Vocal Harmony & Blending
• Vocal Technique & Diction
• Musicality & Dynamics
• Rhythm & Ensemble Coordination
• Song Selection & Arrangement
• No marks for makeup, costumes or stage actions', 6, 5, 11, 8, 10, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-folk-orchestra', 'Folk Orchestra', null, 'Music', null, '• Team of max 12 performers (not more than 9 participants and 3 accompanists)
• Accompanists must wear attire different from participants, sit/stand separately and not lead the team
• Accompaniment must be live; recorded music not permitted.
• Singing strictly prohibited
• Instruments should primarily be traditional folk instruments
• Present the folk orchestra of any one State/Region only
• No background set-up allowed; music set-up within 10 minutes
• Dance is discouraged
• Set design and visual appeal are not evaluated', '• Authenticity & Folk Flavor
• Composition & Arrangement
• Technical Skill (Sur/Laya)
• Ensemble Synchronization
• Overall Impact', 9, 3, 12, 8, 10, 10, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('music-western-instrumental', 'Western Instrumental (Solo)', null, 'Music', null, '• Accompaniment must be live; recorded music, patches or keyboard presets not allowed
• Perform Western music on any percussion or non-percussion instrument
• Any one genre/style or a fusion of Western styles', '• Technical Proficiency
• Musicianship & Dynamics
• Rhythmic Accuracy & Timing
• Selection & Arrangement
• Overall Impact', 1, 3, 4, 6, 8, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('dance-folk-tribal', 'Folk/Tribal Dance', null, 'Dance', null, '• Live accompaniment; recorded music or audio/CDs not permitted
• Primitive or folk (Indian style) or tribal dance of India, not classical
• Three copies of a brief theme note (Hindi/English) preferably submitted at the registration/reporting desk of the venue
• Team removes its own sets and props immediately after performance', '• Authenticity & Cultural Representation
• Choreography, Coordination, Formation & Synchronisation
• Creativity, Costumes, Props & Makeup
• Energy, Expression & Rhythmic Precision
• Overall Impact', 10, 5, 15, 8, 10, 10, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('dance-classical', 'Classical Dance (Indian)', null, 'Dance', null, '• Approved schools: Kathak, Kathakali, Bharatnatyam, Manipuri, Kuchipudi, Mohiniyattam, Odissi, Sattriya
• Live accompaniment; recorded music or audio/CDs not permitted
• Three copies of a brief note on the dance story (if any) and the accompanying song with meaning, in Hindi or English, at registration', '• Taal
• Technique
• Rhythm
• Abhinaya (expression)
• Costumes
• Footwork
• Overall impression', 1, 5, 6, 8, 10, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('dance-creative-choreography', 'Creative Choreography', null, 'Dance', null, '• Clear theme or message through one dance form or a fusion; suitable for public viewing, preferably youth-centric, nation-centric or on social issues
• Accompanists may help with props, technical cues, background narration or effects; mostly off-stage and not part of the performance
• Recorded music allowed, with care in song selection
• Three copies of a brief theme note with the entry form at registration
• Teams bring or arrange their own props
• Set design is not considered for marking', '• Theme & Message Clarity
• Choreography & Creativity
• Synchronization & Coordination
• Use of Stage & Props
• Costumes
• Overall Impact', 12, 3, 15, 8, 10, 5, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('lit-general-quiz', 'General Quiz', null, 'Literary', null, '• Written preliminary round; selected teams go to the final
• Finals are oral and include audio-visual questions
• Evaluation rules, time per question and round types announced before the competition
• Quiz Master''s decisions are final and binding', null, 3, null, 3, null, null, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('lit-elocution-hindi', 'Vagmita (Hindi Elocution)', 'वाग्मिता (हिंदी भाषण)', 'Literary', null, '• One speaker per university
• Medium of expression: Hindi only
• Topic announced at the manager''s meeting
• Prose or poetry, not a song
• Reading from paper or any other source strictly prohibited', '• Content & Relevance
• Language & Expression
• Delivery & Oratory Skills
• Organization & Structure
• Overall Impact', 1, null, 1, 4, 5, null, 1) on conflict (id) do update set title = excluded.title, hindi_name = excluded.hindi_name, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('lit-elocution-english', 'Elocution (English)', null, 'Literary', null, '• One speaker per university
• Medium of expression: English only
• Topic announced at the manager''s meeting
• Prose or poetry, not a song
• Reading from paper or any other source strictly prohibited', '• Content & Relevance
• Language & Expression
• Delivery & Oratory Skills
• Organization & Structure
• Overall Impact', 1, null, 1, 4, 5, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('lit-debate-english', 'Debate (English)', null, 'Literary', null, '• Two debaters per university: one FOR, one AGAINST the motion
• Medium of expression: English only
• FOR speaks first (4-5 min), then AGAINST (4-5 min); no rebuttal round
• Topic announced at the manager''s meeting
• Reading from paper or any other source strictly prohibited', '• Content & Argumentation
• Logical Structure & Coherence
• Language & Expression
• Delivery & Oratory Skills
• Overall Impact', 2, null, 2, 4, 5, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('lit-debate-hindi', 'Vaad Vivaad (Hindi Debate)', 'वाद-विवाद (हिंदी)', 'Literary', null, '• Two debaters per university: one FOR, one AGAINST the motion
• Medium of expression: Hindi only
• FOR speaks first (4-5 min), then AGAINST (4-5 min); no rebuttal round
• Topic announced at the manager''s meeting
• Reading from paper or any other source strictly prohibited', '• Content & Argumentation
• Logical Structure & Coherence
• Language & Expression
• Delivery & Oratory Skills
• Overall Impact', 2, null, 2, 4, 5, null, 1) on conflict (id) do update set title = excluded.title, hindi_name = excluded.hindi_name, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('theatre-one-act-play', 'One Act Play', null, 'Theatre', null, '• Timing starts at the signal or when the team starts the introduction, whichever is earlier
• Strict max 20 minutes for stage set-up and removal; clear the stage after performance
• Accompanists speak from the background or play background music; they do not appear on stage
• Teams bring own sets, props, makeup; general lighting and ordinary furniture on prior request
• Hindi, English or any regional language; for a regional language submit a synopsis with Hindi/English translation to the competition in-charge on registration day', '• Theme
• Acting
• Stagecraft
• Design
• Overall impression', 9, 5, 14, 25, 30, 20, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('theatre-skit', 'Skit', null, 'Theatre', null, '• Makeup, drapery and background music allowed; no personal remarks, aspersions or character assassination
• Three copies of the theme synopsis with language (Hindi or English) on registration day
• Strictly avoid vulgarity or bitter insinuations; only innocent satire or humour
• Max 10 minutes for stage set-up and removal', '• Theme
• Acting
• Stagecraft
• Design
• Overall impression', 6, 3, 9, 8, 10, 10, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('theatre-mime', 'Mime', null, 'Theatre', null, null, '• Concept, Storyline & Creativity
• Clarity of Illusion (Space Work)
• Expression & Focus
• Use of Elements (Makeup & Music)
• Overall Impact', 6, 2, 8, 4, 5, 1, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('theatre-mimicry', 'Mimicry', null, 'Theatre', null, '• May mimic sounds of machines and speeches of well-known persons, including film personalities', '• Skill of imitation
• Variety of sounds and voices
• Overall presentation', 1, null, 1, 4, 5, 2, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('fa-painting', 'On the Spot Painting', null, 'Fine Arts', null, '• Theme announced at the start of the competition
• Total time 2 hours 30 minutes
• Participants bring own supplies; mobile phones and digital devices strictly prohibited during the event
• Half imperial drawing paper (22" x 15") provided by the host institute
• Any one medium: acrylic, water, poster, pastel, oil colours etc.
• Bring your own drawing board or easel (advised)', '• Relevance to Theme
• Creativity & Originality
• Composition & Layout
• Colour Harmony & Technique
• Overall Aesthetic Appeal', 1, null, 1, 120, 150, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('fa-collage', 'Collage', null, 'Fine Arts', null, '• Theme announced at the start of the competition
• Total time 2 hours 30 minutes
• Participants bring own supplies; mobile phones and digital devices strictly prohibited during the event
• Half imperial drawing paper (22" x 15") provided by the host institute
• Only materials from old magazines and newspapers
• No scissors, cutters or blades; tear/cut by hand
• Bring own adhesive and materials', '• Relevance to Theme
• Creativity & Innovation
• Neatness & Craftsmanship
• Composition & Layout
• Visual Impact & Aesthetic Appeal', 1, null, 1, 120, 150, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('fa-poster', 'Poster Making', null, 'Fine Arts', null, '• Theme announced at the start of the competition
• Total time 2 hours 30 minutes
• Participants bring own supplies; mobile phones and digital devices strictly prohibited during the event
• Half imperial drawing paper (22" x 15") provided by the host institute
• Any one medium: acrylic, water, poster, pastel colours etc.
• Bring your own drawing board or easel (advised)', '• Relevance to Theme
• Creativity & Originality
• Visual Impact & Presentation
• Clarity of Message
• Overall Composition & Neatness', 1, null, 1, 120, 150, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('fa-clay', 'Clay Modelling', null, 'Fine Arts', null, '• Theme announced at the start of the competition
• Total time 2 hours 30 minutes
• Max model size 12 x 12 x 12 inches (30 cm cube)
• Bring non-electric hand-held tools, water sprays/bowls, cloths, aprons or gloves; armatures allowed
• Bring a wooden plank/plywood base, min 2 ft x 2 ft and 12 mm thick
• Prohibited: electric/battery tools, heating equipment, hair dryers, pre-moulded parts, external decorations, paint, glitter, sequins, fabric, other clay types
• Mobile phones and digital devices strictly prohibited', '• Relevance to Theme
• Creativity & Originality
• Technique & Detailing
• Structural Stability
• Aesthetic Appeal & Finish', 1, null, 1, 120, 150, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('fa-cartooning', 'Cartooning', null, 'Fine Arts', null, '• Theme announced at the start of the competition
• Total time 2 hours 30 minutes
• Participants bring own supplies; mobile phones and digital devices strictly prohibited during the event
• Half imperial drawing paper (22" x 15") provided by the host institute
• Any one medium: acrylic, water, poster, pastel colours etc.
• Bring your own drawing board or easel (advised)', '• Relevance to Theme
• Creativity & Originality
• Artistic Composition & Design
• Technique & Use of Medium
• Overall Visual Impact', 1, null, 1, 120, 150, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;
insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university) values ('fa-rangoli', 'Rangoli', null, 'Fine Arts', null, '• Theme announced at the start of the event
• Total time 2 hours 30 minutes
• Size: max 4 ft x 4 ft (4 ft diameter if circular); min 2.5 ft x 2.5 ft; made on the space allotted
• Bring own materials: rangoli powders/colours, flower petals, coloured sawdust or food grains
• No pasting/gluing; no dies, stencils, moulds, mechanical tools; freehand only
• Traditional forms such as Mandna, Alpana, Alekhan, Kolam, Rangoli allowed
• Mobile phones and digital devices strictly prohibited', '• Relevance to Theme
• Creativity & Innovation
• Design & Composition
• Neatness & Precision
• Colour Harmony & Aesthetic Appeal', 1, null, 1, 120, 150, null, 1) on conflict (id) do update set title = excluded.title, category = excluded.category, rules = excluded.rules;

insert into public.events (id, title, hindi_name, category, description, rules, judging_criteria, max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes, entries_per_university, venue_coordinator_name) values
  ('cultural-procession', 'Cultural Procession', 'सांस्कृतिक शोभायात्रा', 'Miscellaneous', 'Assembly Point: Main Gate of the Institute of Environment and Sustainable Development. Time: 01:00 PM.', 'All participating university contingents assemble at the Main Gate of the Institute of Environment and Sustainable Development at 01:00 PM.', 'Non-competitive inaugural cultural procession.', 60, 0, 60, 0, 0, 0, 1, 'Prof. Seema Tiwari'),
  ('managers-meet', 'Manager''s Meet', 'प्रबंधक बैठक', 'Miscellaneous', 'Senate Hall, Swatantrata Bhawan', 'Mandatory briefing for Contingent Managers and Officials.', 'Non-competitive schedule event.', 0, 0, 0, 0, 0, 0, 1, 'Prof. Seema Tiwari'),
  ('opening-ceremony', 'Opening Ceremony', 'उद्घाटन समारोह', 'Miscellaneous', 'Inaugural ceremony of Kashi Yuva Mahotsav 2027 at Swatantrata Bhawan.', 'All university contingents to be seated by 03:45 PM.', 'Non-competitive inaugural ceremony.', 0, 0, 0, 0, 0, 0, 1, 'Prof. Seema Tiwari'),
  ('valedictory-ceremony', 'Valedictory Ceremony', 'समापन समारोह', 'Miscellaneous', 'Closing and prize distribution ceremony at Swatantrata Bhawan.', 'Valedictory Ceremony and prize distribution at Swatantrata Bhawan, 10:00 AM.', 'Closing ceremony.', 0, 0, 0, 0, 0, 0, 1, 'Prof. Seema Tiwari')
on conflict (id) do update set title = excluded.title, hindi_name = excluded.hindi_name, category = excluded.category, description = excluded.description, rules = excluded.rules, venue_coordinator_name = excluded.venue_coordinator_name;

insert into public.festival_contacts (id, label, phone, position) values ('contact_dr_bala_lakhendra', 'Dr. Bala Lakhendra (Cultural Co-ordinator, Kashi Yuva Mahotsav)', '7985735729', 1) on conflict (id) do update set label = excluded.label, phone = excluded.phone, position = excluded.position;
insert into public.festival_contacts (id, label, phone, position) values ('contact_shri_nityanand_tiwari', 'Shri Nityanand Tiwari (Student Counsellor, Dean of Students Office)', '9415622085', 2) on conflict (id) do update set label = excluded.label, phone = excluded.phone, position = excluded.position;
insert into public.festival_contacts (id, label, phone, position) values ('contact_dr_sanjeev_kumar_ranjan', 'Dr. Sanjeev Kumar Ranjan (Dean of Students Office)', '9889863702', 3) on conflict (id) do update set label = excluded.label, phone = excluded.phone, position = excluded.position;
