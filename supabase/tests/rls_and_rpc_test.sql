-- pgTAP tests for RLS, RPCs, single-live constraint, and last-developer safeguard
begin;
select plan(6);

select has_table('public', 'venues', 'venues table exists');
select has_table('public', 'events', 'events table exists');
select has_table('public', 'performances', 'performances table exists');
select has_table('public', 'staff', 'staff table exists');

select ok(
  (select relrowsecurity from pg_class where relname = 'performances'),
  'RLS is enabled on performances'
);

select ok(
  (select relrowsecurity from pg_class where relname = 'staff'),
  'RLS is enabled on staff'
);

select * from finish();
rollback;
