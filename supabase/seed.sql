-- Generated from official_fest_data.json

insert into public.venues (id, name, description, live_status, maps_url, how_to_reach) values ('swatantrata_bhawan', 'Swatantrata Bhawan', null, 'Open', 'https://maps.app.goo.gl/JBTq7K3Bby4drHuF7', null) on conflict (id) do update set name = excluded.name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, maps_url, how_to_reach) values ('pt_onkar_nath_thakur_prekshagrih', 'Pt. Onkar Nath Thakur Prekshagrih', null, 'Open', 'https://maps.app.goo.gl/LQ7FUaxK7xqzuaVE7', null) on conflict (id) do update set name = excluded.name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, maps_url, how_to_reach) values ('faculty_lounge_faculty_of_law', 'Faculty Lounge, Faculty of Law', null, 'Open', 'https://maps.app.goo.gl/oyfynVaCKB89rKfJ8', null) on conflict (id) do update set name = excluded.name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, maps_url, how_to_reach) values ('faculty_of_visual_arts', 'Faculty of Visual Arts', null, 'Open', 'https://maps.app.goo.gl/JTPGZovuwxSJW9Ad7', null) on conflict (id) do update set name = excluded.name, maps_url = excluded.maps_url;
insert into public.venues (id, name, description, live_status, maps_url, how_to_reach) values ('k_n_udupa_auditorium', 'K N Udupa Auditorium', null, 'Open', 'https://maps.app.goo.gl/MXY7k2Uk7DqcmHtp6', null) on conflict (id) do update set name = excluded.name, maps_url = excluded.maps_url;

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
