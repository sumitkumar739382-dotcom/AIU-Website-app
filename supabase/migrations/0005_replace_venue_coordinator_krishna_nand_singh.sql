-- Migration 0005: Replace Prof. A.D Singh with Prof. Krishna Nand Singh

update public.venues
set coordinator_name = 'Prof. Krishna Nand Singh'
where id = 'faculty_lounge_faculty_of_law'
   or coordinator_name ilike '%A.D%Singh%';

update public.events
set venue_coordinator_name = 'Prof. Krishna Nand Singh',
    venue_coordinator_phone = null
where id in (
  'lit-elocution-english',
  'lit-debate-hindi',
  'lit-debate-english',
  'lit-elocution-hindi',
  'lit-general-quiz'
)
   or venue_coordinator_name ilike '%A.D%Singh%';
