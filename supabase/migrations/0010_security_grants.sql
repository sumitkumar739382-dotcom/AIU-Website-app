-- Migration 0010: Defense-in-depth least-privilege table grants
-- RLS already blocks anon reads on staff, audit_log, and imports; revoking
-- table-level SELECT removes unnecessary privileges for the anon role.

revoke select on table public.staff from anon;
revoke select on table public.audit_log from anon;
revoke select on table public.imports from anon;
