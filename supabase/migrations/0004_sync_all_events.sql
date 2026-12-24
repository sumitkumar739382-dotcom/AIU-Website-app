-- Migration 0004: Ensure all 31 official events (27 competitions + 4 schedule/ceremony events) exist in public.events

insert into public.events (
  id, title, hindi_name, category, description, rules, judging_criteria,
  max_participants, max_accompanists, max_total, min_minutes, max_minutes, setup_minutes,
  entries_per_university, venue_coordinator_name, venue_coordinator_phone
) values
(
  'cultural-procession',
  'Cultural Procession',
  'सांस्कृतिक शोभायात्रा',
  'Dance',
  'Assembly Point: Main Gate of the Institute of Environment and Sustainable Development. Time: 01:00 PM.',
  'All participating university contingents assemble at the Main Gate of the Institute of Environment and Sustainable Development at 01:00 PM.',
  'Non-competitive inaugural cultural procession.',
  60, 0, 60, 0, 0, 0, 1, 'Prof. Seema Tiwari', null
),
(
  'managers-meet',
  'Manager''s Meet',
  'प्रबंधक बैठक',
  'Literary',
  'Senate Hall, Swatantrata Bhawan',
  'Mandatory briefing for Contingent Managers and Officials.',
  'Non-competitive schedule event.',
  0, 0, 0, 0, 0, 0, 1, 'Prof. Seema Tiwari', null
),
(
  'opening-ceremony',
  'Opening Ceremony',
  'उद्घाटन समारोह',
  'Dance',
  'Inaugural ceremony of Kashi Yuva Mahotsav 2027 at Swatantrata Bhawan.',
  'All university contingents to be seated by 03:45 PM.',
  'Non-competitive inaugural ceremony.',
  0, 0, 0, 0, 0, 0, 1, 'Prof. Seema Tiwari', null
),
(
  'valedictory-ceremony',
  'Valedictory Ceremony',
  'समापन समारोह',
  'Dance',
  'Closing and prize distribution ceremony at Swatantrata Bhawan.',
  'Valedictory Ceremony and prize distribution at Swatantrata Bhawan, 10:00 AM.',
  'Closing ceremony.',
  0, 0, 0, 0, 0, 0, 1, 'Prof. Seema Tiwari', null
)
on conflict (id) do update set
  title = excluded.title,
  hindi_name = excluded.hindi_name,
  category = excluded.category,
  description = excluded.description,
  rules = excluded.rules,
  judging_criteria = excluded.judging_criteria,
  max_participants = excluded.max_participants,
  max_accompanists = excluded.max_accompanists,
  max_total = excluded.max_total,
  min_minutes = excluded.min_minutes,
  max_minutes = excluded.max_minutes,
  setup_minutes = excluded.setup_minutes,
  entries_per_university = excluded.entries_per_university,
  venue_coordinator_name = excluded.venue_coordinator_name,
  venue_coordinator_phone = null;

update public.events
set description = 'Schedule: Day 2 (7 Jan 2027), 09:30 AM - first 9 plays. Day 3 (8 Jan 2027), 09:30 AM - 10th play to the last play. Venue: Swatantrata Bhawan.'
where id = 'theatre-one-act-play' and coalesce(description, '') = '';

update public.events
set description = 'Schedule: 9 Jan 2027 - Quiz (Prelims) 10:00 AM, Quiz (Final) 02:30 PM. Venue: Faculty of Law.'
where id = 'lit-general-quiz' and coalesce(description, '') = '';
