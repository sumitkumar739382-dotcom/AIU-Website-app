-- Migration 0003: Add coordinator_name to venues and sync event venue coordinators (no phone numbers)

alter table public.venues
  add column if not exists coordinator_name text;

update public.venues set coordinator_name = 'Prof. Seema Tiwari' where id = 'swatantrata_bhawan';
update public.venues set coordinator_name = 'Prof. Sangeeta Pandit' where id = 'pt_onkar_nath_thakur_prekshagrih';
update public.venues set coordinator_name = 'Prof. Jasminder Kaur' where id = 'faculty_of_visual_arts';
update public.venues set coordinator_name = 'Prof. A.D Singh' where id = 'faculty_lounge_faculty_of_law';
update public.venues set coordinator_name = null where id = 'k_n_udupa_auditorium';

update public.events
set venue_coordinator_name = 'Prof. Seema Tiwari', venue_coordinator_phone = null
where id in (
  'cultural-procession', 'music-folk-orchestra', 'dance-folk-tribal',
  'dance-creative-choreography', 'theatre-one-act-play', 'theatre-skit',
  'theatre-mime', 'managers-meet', 'opening-ceremony', 'valedictory-ceremony'
);

update public.events
set venue_coordinator_name = 'Prof. Sangeeta Pandit', venue_coordinator_phone = null
where id in (
  'music-western-vocal', 'music-group-song-indian', 'music-group-song-western',
  'music-western-instrumental', 'dance-classical', 'theatre-mimicry'
);

update public.events
set venue_coordinator_name = 'Prof. Jasminder Kaur', venue_coordinator_phone = null
where id in (
  'fa-painting', 'fa-collage', 'fa-poster', 'fa-clay', 'fa-cartooning', 'fa-rangoli'
);

update public.events
set venue_coordinator_name = 'Prof. A.D Singh', venue_coordinator_phone = null
where id in (
  'lit-general-quiz', 'lit-elocution-hindi', 'lit-elocution-english',
  'lit-debate-english', 'lit-debate-hindi'
);

update public.events
set venue_coordinator_name = null, venue_coordinator_phone = null
where id in (
  'music-classical-vocal', 'music-classical-percussion',
  'music-classical-non-percussion', 'music-light-vocal'
);
