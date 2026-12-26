// Home page renderer — vibrant Kashi Yuva Mahotsav 2027 stage-light hero, bunting, 12-colour Quick Access & artwork showcase
import { clear, el, isCompetitionEvent, navigate, safeMailtoHref, safeTelHref } from '../utils.js';
import { OFFICIAL_MESSAGES } from '../static-content.js';
import { icon } from '../icons.js';
import { state, strings, unreadNoticeCount } from '../store.js';
import { buildInstallCard, cardKeyActivate, sectionHeader } from './common.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

// Colourful scalloped festival bunting under the official header (zero inline styles)
function buildBunting() {
  const svg = svgEl('svg', {
    class: 'home-bunting-svg',
    viewBox: '0 0 1200 44',
    preserveAspectRatio: 'xMidYMin slice',
    'aria-hidden': 'true',
  });
  const palette = [
    'bunting-rani',
    'bunting-marigold',
    'bunting-teal',
    'bunting-violet',
    'bunting-maroon',
    'bunting-gold',
  ];
  const flags = 24;
  const step = 1200 / flags;
  svg.appendChild(svgEl('path', { class: 'bunting-cord', d: 'M0 4 Q 300 18 600 4 T 1200 4' }));
  for (let i = 0; i < flags; i += 1) {
    const x1 = i * step + 2;
    const x2 = (i + 1) * step - 2;
    const mid = (x1 + x2) / 2;
    const t = i / flags;
    const yBase = Math.round(4 + Math.sin(t * Math.PI * 2) * 5.5);
    svg.appendChild(
      svgEl('polygon', {
        class: palette[i % palette.length],
        points: `${x1.toFixed(1)},${yBase} ${x2.toFixed(1)},${yBase} ${mid.toFixed(1)},${yBase + 29}`,
      }),
    );
  }
  return el('div', { className: 'home-bunting-wrap', 'aria-hidden': 'true' }, svg);
}

// Subtle line motifs for music, dance, theatre, literature & fine arts (CSP-safe SVG)
function buildDisciplineMotifs() {
  const svg = svgEl('svg', {
    class: 'fest-motifs',
    viewBox: '0 0 960 280',
    preserveAspectRatio: 'xMidYMid slice',
    'aria-hidden': 'true',
  });

  // Music: flowing eighth notes (top left-center)
  svg.appendChild(svgEl('path', { class: 'fest-motif-stroke', d: 'M72 68 V34 L106 26 V60' }));
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '65', cy: '68', r: '7' }));
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '99', cy: '60', r: '7' }));

  // Dance: ghungroo / rhythmic swirl ribbon (bottom left)
  svg.appendChild(svgEl('path', { class: 'fest-motif-stroke', d: 'M24 236 C78 190 132 260 186 212' }));
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '58', cy: '220', r: '4' }));
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '104', cy: '228', r: '4' }));
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '148', cy: '234', r: '4' }));

  // Theatre: smiling mask outline (center-right)
  svg.appendChild(
    svgEl('path', {
      class: 'fest-motif-stroke',
      d: 'M570 46 Q602 34 634 46 V82 Q602 114 570 82 Z',
    }),
  );
  svg.appendChild(svgEl('path', { class: 'fest-motif-stroke', d: 'M584 64 Q590 58 596 64' }));
  svg.appendChild(svgEl('path', { class: 'fest-motif-stroke', d: 'M608 64 Q614 58 620 64' }));
  svg.appendChild(svgEl('path', { class: 'fest-motif-stroke', d: 'M586 80 Q602 92 618 80' }));

  // Literature: open book & quill arc (bottom center)
  svg.appendChild(
    svgEl('path', {
      class: 'fest-motif-stroke',
      d: 'M430 242 Q458 228 486 242 Q514 228 542 242 V204 Q514 190 486 204 Q458 190 430 204 Z',
    }),
  );
  svg.appendChild(svgEl('path', { class: 'fest-motif-stroke', d: 'M486 204 V242' }));

  // Fine Arts: lotus petals & palette dots (right edge)
  svg.appendChild(
    svgEl('path', {
      class: 'fest-motif-stroke',
      d: 'M858 228 Q840 190 858 164 Q876 190 858 228 Z',
    }),
  );
  svg.appendChild(
    svgEl('path', {
      class: 'fest-motif-stroke',
      d: 'M858 228 Q816 206 812 178 Q844 190 858 228 Z',
    }),
  );
  svg.appendChild(
    svgEl('path', {
      class: 'fest-motif-stroke',
      d: 'M858 228 Q900 206 904 178 Q872 190 858 228 Z',
    }),
  );
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '896', cy: '64', r: '5' }));
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '916', cy: '78', r: '4' }));
  svg.appendChild(svgEl('circle', { class: 'fest-motif-fill', cx: '882', cy: '84', r: '3.5' }));

  return svg;
}

// Parse ISO YYYY-MM-DD from data/aiu_unifest_content.json without timezone drift
function parseIsoUtcDay(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function getFestivalCountdown(datesObj, s) {
  const startUtc = parseIsoUtcDay(datesObj?.start);
  const endUtc = parseIsoUtcDay(datesObj?.end);
  if (startUtc === null || endUtc === null) return null;

  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dayMs = 86400000;

  if (todayUtc < startUtc) {
    const diff = Math.round((startUtc - todayUtc) / dayMs);
    return {
      value: String(diff),
      label: diff === 1 ? s.fest_countdown_day_one : s.fest_countdown_days,
    };
  }
  if (todayUtc === startUtc) {
    return { value: 'Day 1', label: s.fest_countdown_today };
  }
  if (todayUtc <= endUtc) {
    const dayNum = Math.round((todayUtc - startUtc) / dayMs) + 1;
    return { value: `Day ${dayNum}`, label: s.fest_countdown_live };
  }
  return { value: '2027', label: s.fest_countdown_done };
}

export function renderHome(container, rerender) {
  const s = strings();
  const official = state.officialContent;
  const festDates = official?.festival?.dates || null;
  const dateDisplay = festDates?.display || s.date_pill;
  const contacts = official?.contacts || [];
  const eventsCount = state.events.filter((ev) => isCompetitionEvent(ev) || ev.id === 'cultural-procession').length;
  const disciplinesCount = new Set(
    state.events.filter((ev) => isCompetitionEvent(ev) && ev.category).map((ev) => ev.category),
  ).size;
  const venuesCount = state.venues.length;
  const savedCount = state.prefs.savedEventIds.length;
  const brochurePath = '/brochure/Kashi_Yuva_Mahotsav_2027_Brochure.pdf';
  const countdown = getFestivalCountdown(festDates, s);

  const root = el('div', { className: 'home-layout' });

  // 1. Colourful bunting flush beneath the official header
  root.appendChild(buildBunting());

  // 2. Stage-light hero (violet to rani pink, confetti, subtle cultural motifs & countdown from real data dates)
  const statItems = [
    disciplinesCount > 0 ? `${disciplinesCount} ${s.fest_stat_disciplines}` : '',
    eventsCount > 0 ? `${eventsCount} ${s.events_count_suffix}` : '',
    venuesCount > 0 ? `${venuesCount} ${s.fest_stat_venues}` : '',
    s.fest_stat_days,
  ].filter(Boolean);

  root.appendChild(
    el(
      'section',
      { className: 'fest-hero', 'aria-label': s.welcome_title },
      el('div', { className: 'fest-hero-spotlights', 'aria-hidden': 'true' }),
      el('div', { className: 'fest-confetti', 'aria-hidden': 'true' }),
      buildDisciplineMotifs(),
      el(
        'div',
        { className: 'home-intro-copy' },
        el('p', { className: 'home-intro-kicker', text: `${dateDisplay} · BHU, Varanasi` }),
        el('h1', { className: 'home-intro-title', text: s.welcome_title }),
        el('p', { className: 'home-intro-sub', text: s.welcome_desc }),
        el(
          'div',
          { className: 'home-intro-stats' },
          ...statItems.flatMap((label, idx) =>
            idx === 0
              ? [el('span', { text: label })]
              : [el('span', { className: 'home-intro-dot', 'aria-hidden': 'true', text: '·' }), el('span', { text: label })],
          ),
        ),
        el(
          'div',
          { className: 'home-intro-actions' },
          el('a', { href: '/events', className: 'btn btn-marigold btn-sm' }, s.fest_explore_events_cta),
          el('a', { href: '/venues', className: 'btn fest-hero-ghost btn-sm' }, s.tile_venues),
        ),
      ),
      countdown
        ? el(
            'div',
            { className: 'fest-countdown' },
            el('span', { className: 'fest-countdown-num', text: countdown.value }),
            el('span', { className: 'fest-countdown-label', text: countdown.label }),
            el('span', { className: 'fest-countdown-date', text: s.date_pill }),
          )
        : null,
    ),
  );

  // 3. Quick Access grid — 12 destinations, each with a distinct festival colour & large icon
  const unreadNotices = unreadNoticeCount();
  const quickAccessItems = [
    {
      path: '/events',
      icon: 'calendar',
      tone: 'rani',
      title: s.tile_events,
      sub: eventsCount > 0 ? `${eventsCount} ${s.events_count_suffix} · ${s.tile_events_sub}` : s.tile_events_sub,
    },
    {
      path: '/venues',
      icon: 'compass',
      tone: 'violet',
      title: s.tile_venues,
      sub: venuesCount > 0 ? `${venuesCount} · ${s.tile_venues_sub}` : s.tile_venues_sub,
    },
    {
      path: '/accommodation',
      icon: 'building',
      tone: 'marigold',
      title: s.tile_accommodation,
      sub: s.tile_accommodation_sub,
    },
    {
      path: '/gallery',
      icon: 'image',
      tone: 'teal',
      title: s.tile_gallery,
      sub: s.tile_gallery_sub,
    },
    {
      path: '/lost-found',
      icon: 'package',
      tone: 'maroon',
      title: s.tile_lost_found,
      sub: s.tile_lost_found_sub,
    },
    {
      path: '/committee',
      icon: 'users',
      tone: 'indigo',
      title: s.tile_committee,
      sub: s.tile_committee_sub,
    },
    {
      path: '/rules-info',
      icon: 'gavel',
      tone: 'saffron',
      title: s.tile_rules_info,
      sub: s.tile_rules_info_sub,
    },
    {
      path: '/about',
      icon: 'info',
      tone: 'emerald',
      title: s.tile_about,
      sub: s.tile_about_sub,
    },
    {
      path: '/notices',
      icon: 'megaphone',
      tone: 'plum',
      title: s.tile_notices,
      sub: s.tile_notices_sub,
      badge: unreadNotices > 0 ? String(unreadNotices) : '',
    },
    {
      path: '/help',
      icon: 'shield',
      title: s.tile_emergency,
      sub: s.tile_emergency_sub,
      emergency: true,
    },
    {
      path: '/settings',
      icon: 'bookmarkCheck',
      tone: 'ganga',
      title: s.tile_schedule,
      sub: savedCount > 0 ? `${savedCount} · ${s.tile_schedule_sub}` : s.tile_schedule_sub,
    },
    {
      path: '/settings',
      icon: 'settings',
      tone: 'gold',
      title: s.tile_settings,
      sub: s.tile_settings_sub,
    },
  ];

  root.appendChild(
    el(
      'section',
      { className: 'home-section stack-sm', 'aria-label': s.quick_access },
      sectionHeader(s.quick_access),
      el(
        'div',
        { className: 'quick-access-grid' },
        ...quickAccessItems.map((item) =>
          el(
            'a',
            {
              href: item.path,
              className: item.emergency
                ? 'quick-tile quick-tile-emergency'
                : `quick-tile quick-tone-${item.tone || 'maroon'}`,
            },
            el(
              'div',
              { className: 'quick-tile-top' },
              el('span', { className: 'quick-tile-icon', 'aria-hidden': 'true' }, icon(item.icon, 28)),
              item.badge
                ? el('span', { className: 'quick-tile-badge', text: item.badge })
                : null,
            ),
            el(
              'div',
              { className: 'quick-tile-body' },
              el('span', { className: 'quick-tile-title', text: item.title }),
              el('span', { className: 'quick-tile-sub', text: item.sub }),
            ),
          ),
        ),
      ),
    ),
  );

  // 4. Existing event & campus artwork showcase
  const showcaseItems = [
    {
      href: '/events',
      src: '/images/img_cultural_music_dance.webp',
      alt: 'Indian classical dancer, sitar, and tabla under warm stage lights',
      title: s.fest_showcase_music_title,
      sub: s.fest_showcase_music_sub,
    },
    {
      href: '/events',
      src: '/images/img_theatre_literary_arts.webp',
      alt: 'Theatre masks, painter palette, diya lamp, and literary manuscript under spotlights',
      title: s.fest_showcase_arts_title,
      sub: s.fest_showcase_arts_sub,
    },
    {
      href: '/venues',
      src: '/images/img_bhu_hero_banner.webp',
      alt: 'Banaras Hindu University gate decorated with marigold garlands at dusk',
      title: s.fest_showcase_campus_title,
      sub: s.fest_showcase_campus_sub,
    },
  ];

  root.appendChild(
    el(
      'section',
      { className: 'home-section stack-sm', 'aria-label': s.fest_showcase_heading },
      sectionHeader(s.fest_showcase_heading),
      el(
        'div',
        { className: 'fest-showcase-grid' },
        ...showcaseItems.map((card) =>
          el(
            'a',
            { href: card.href, className: 'fest-showcase-card' },
            el('img', {
              src: card.src,
              alt: card.alt,
              className: 'fest-showcase-img',
              width: '1200',
              height: '900',
              loading: 'lazy',
              decoding: 'async',
            }),
            el(
              'div',
              { className: 'fest-showcase-overlay' },
              el('span', { className: 'fest-showcase-title', text: card.title }),
              el('span', { className: 'fest-showcase-sub', text: card.sub }),
            ),
          ),
        ),
      ),
    ),
  );

  // 5. Brochure + Install App side-by-side utility band
  const installStrip = buildInstallCard(rerender);
  root.appendChild(
    el(
      'section',
      { className: installStrip ? 'home-section utility-strip' : 'home-section utility-strip utility-strip-single' },
      el(
        'div',
        { className: 'utility-block stack-xs' },
        el('h2', { className: 'utility-heading', text: s.official_brochure_title }),
        el('p', { className: 'm-0 text-sm muted-text', text: s.official_brochure_sub }),
        el(
          'div',
          { className: 'row-wrap mt-sm' },
          el(
            'a',
            {
              href: brochurePath,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'btn btn-primary btn-sm',
            },
            s.view_brochure,
          ),
          el(
            'a',
            {
              href: brochurePath,
              download: 'Kashi_Yuva_Mahotsav_2027_Brochure.pdf',
              className: 'btn btn-outline btn-sm',
            },
            s.download_brochure,
          ),
        ),
      ),
      installStrip || null,
    ),
  );

  // 6. Official Messages — flat editorial rows separated by hairlines
  root.appendChild(
    el(
      'section',
      { className: 'home-section stack-sm' },
      el(
        'div',
        { className: 'section-header' },
        sectionHeader(s.messages_title),
        el('a', { href: '/messages', className: 'text-link text-sm', text: s.all_messages_link }),
      ),
      el(
        'div',
        { className: 'messages-grid' },
        ...OFFICIAL_MESSAGES.slice(0, 2).map((msg) =>
          el(
            'article',
            {
              className: 'message-excerpt row-start',
              role: 'button',
              tabIndex: 0,
              onClick: () => navigate('/messages'),
              onKeydown: cardKeyActivate(() => navigate('/messages')),
            },
            el('img', {
              src: msg.photo,
              alt: msg.name,
              className: 'dignitary-photo',
              width: '72',
              height: '88',
              loading: 'lazy',
            }),
            el(
              'div',
              { className: 'flex-1 stack-xs' },
              el('h3', { className: 'card-subheading', text: msg.name }),
              el('div', { className: 'text-xs muted-text font-semibold', text: msg.designation }),
              el('p', {
                className: 'm-0 text-sm muted-text',
                text: `${msg.paragraphs[0].slice(0, 140)}…`,
              }),
            ),
          ),
        ),
      ),
    ),
  );

  // 7. Festival Contacts — hairline-divided rows (Call/Email button below text, left aligned)
  if (contacts.length > 0) {
    root.appendChild(
      el(
        'section',
        { className: 'home-section stack-sm' },
        el(
          'div',
          { className: 'section-header' },
          sectionHeader(s.emergency_banner_title),
          el('a', { href: '/help', className: 'text-link text-sm', text: s.emergency_bhu_title }),
        ),
        el(
          'div',
          { className: 'editorial-list' },
          ...contacts.map((c) =>
            el(
              'div',
              { className: 'editorial-row stack-xs' },
              el(
                'div',
                { className: 'stack-xs' },
                el('div', { className: 'font-bold', text: c.name }),
                el('div', {
                  className: 'text-sm muted-text',
                  text: [c.role, c.phone || c.email].filter(Boolean).join(' · '),
                }),
              ),
              c.phone
                ? el(
                    'div',
                    { className: 'row-wrap' },
                    el(
                      'a',
                      { href: safeTelHref(c.phone), className: 'btn btn-danger btn-sm' },
                      s.call_now,
                    ),
                  )
                : c.email
                  ? el(
                      'div',
                      { className: 'row-wrap' },
                      el(
                        'a',
                        {
                          href: safeMailtoHref(c.email, official?.festival?.brandName || s.welcome_title),
                          className: 'btn btn-outline btn-sm',
                        },
                        s.email_now,
                      ),
                    )
                  : null,
            ),
          ),
        ),
      ),
    );
  }

  clear(container);
  container.appendChild(root);
}
