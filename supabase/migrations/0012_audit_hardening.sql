-- Migration 0012: Launch audit security hardening
-- 1. Tighten default privileges on future public tables (deny-by-default)
-- 2. Add atomic rate-limit RPC for submit-lost-found Edge Function (eliminates TOCTOU race)
-- 3. Auto-stamp updated_at and updated_by on public.lost_found_items updates

-- 1. Deny-by-default for any future tables created in public schema
alter default privileges in schema public revoke select on tables from anon;
alter default privileges in schema public revoke insert, update, delete on tables from authenticated;

-- 2. Atomic rate-limit helper (service_role only — Edge Function)
create or replace function public.check_lost_found_rate_limit(
  p_ip_hash text,
  p_window_seconds int default 900,
  p_max_requests int default 5
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_window int := greatest(10, least(coalesce(p_window_seconds, 900), 86400));
  v_max int := greatest(1, least(coalesce(p_max_requests, 5), 500));
begin
  if p_ip_hash is null or length(btrim(p_ip_hash)) = 0 then
    return false;
  end if;

  -- Serialize concurrent checks for the same hashed IP inside this transaction
  perform pg_advisory_xact_lock(hashtext(p_ip_hash));

  -- Best-effort cleanup of stale entries older than 24 hours
  delete from public.lost_found_rate_limits
  where created_at < now() - interval '24 hours';

  select count(*) into v_count
  from public.lost_found_rate_limits
  where ip_hash = p_ip_hash
    and created_at >= now() - make_interval(secs => v_window);

  if v_count >= v_max then
    return false;
  end if;

  insert into public.lost_found_rate_limits (ip_hash)
  values (p_ip_hash);

  return true;
end;
$$;

revoke all on function public.check_lost_found_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_lost_found_rate_limit(text, int, int) to service_role;

-- 3. Auto-stamp updated_at and updated_by on lost_found_items updates
create or replace function public.touch_lost_found_updated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.touch_lost_found_updated() from public, anon, authenticated;

drop trigger if exists trg_touch_lost_found_updated on public.lost_found_items;
create trigger trg_touch_lost_found_updated
  before update on public.lost_found_items
  for each row execute function public.touch_lost_found_updated();
