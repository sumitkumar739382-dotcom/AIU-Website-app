-- Migration 0006: Sync Cultural Procession, General Quiz judging criteria, and Collage rules from official PDF

update public.events
set min_minutes = 3,
    max_minutes = 5,
    setup_minutes = null,
    rules = '• Additional event; counts towards the Overall Championship Trophy (3–5 min zonal stage slot)
• Contingents may represent a State, Region or national/integrity culture
• Two participation modes: Introductory Participation (march only) and Performance Participation (cultural troop demonstration)
• Held on the inaugural day before the formal inauguration; contingent in-charges must deposit two university flags (ideal size 6 × 4 ft) near the registration desk
• Host provides flag poles; teams are advised to wear local/regional costumes
• Previous year''s zonal overall champion leads; host university is last; other teams are arranged alphabetically
• Route may be 1–2 km or more depending on venue with a performance area near the end
• University banner is optional (preferred size 10 × 3 ft)
• Host provides PA system with three microphones; recorded music/audio is allowed
• Judging begins at the start of the procession and continues until officially declared finished',
    judging_criteria = 'Judging covers the procession from start to finish (no itemised numeric rubric or marks split published in the brochure).'
where id = 'cultural-procession';

update public.events
set judging_criteria = 'The brochure does not publish a fixed itemised judging rubric or marks distribution; the Quiz Master''s announced marking scheme governs.'
where id = 'lit-general-quiz';

update public.events
set rules = '• Theme/subject is announced at the start; host provides Half-imperial sheet (22 × 15 inches)
• Duration: up to 2 hours 30 minutes
• Use only materials from old magazines and newspapers
• Participants bring magazines/newspapers, adhesive and other required materials
• Scissors, cutters, blades and other sharp cutting tools are prohibited; tearing/cutting must be by hand
• Mobile phones and digital devices are prohibited'
where id = 'fa-collage';
