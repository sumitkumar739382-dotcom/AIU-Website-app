-- Migration 0009: Add 'Miscellaneous' event category and move schedule/ceremony events into it

alter table public.events
  drop constraint if exists events_category_check;

alter table public.events
  add constraint events_category_check
  check (category in ('Music', 'Dance', 'Theatre', 'Literary', 'Fine Arts', 'Miscellaneous'));

update public.events
set category = 'Miscellaneous'
where id in (
  'managers-meet',
  'cultural-procession',
  'opening-ceremony',
  'valedictory-ceremony'
);
