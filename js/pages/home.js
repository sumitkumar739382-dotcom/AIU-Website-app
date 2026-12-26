// Home page renderer — editorial BHU festival hierarchy (no repetitive card grid)
import { clear, el, isCompetitionEvent, navigate, safeMailtoHref, safeTelHref } from '../utils.js';
import { OFFICIAL_MESSAGES } from '../static-content.js';
import { icon } from '../icons.js';
import { state, strings, unreadNoticeCount } from '../store.js';
import { buildInstallCard, cardKeyActivate, sectionHeader } from './common.js';

export function renderHome(container, rerender) {
  const s = strings();
  const official = state.officialContent;
  const contacts = official?.contacts || [];
  const eventsCount = state.events.filter((ev) => isCompetitionEvent(ev) || ev.id === 'cultural-procession').length;
  const venuesCount = state.venues.length;
  const savedCount = state.prefs.savedEventIds.length;
  const brochurePath = '/brochure/Kashi_Yuva_Mahotsav_2027_Brochure.pdf';

  const root = el('div', { className: 'home-layout' });

  // Quiet single-line intro directly below the illustrated banner (does not repeat banner copy)
  root.appendChild(
    el(
      'section',
      { className: 'home-intro' },
      el('h1', { className: 'home-intro-title', text: s.welcome_title }),
      el('p', { className: 'home-intro-sub', text: s.welcome_desc }),
    ),
  );

  const unreadNotices = unreadNoticeCount();

  // Quick Access grid — 13 destinations matching the requested card layout
  const quickAccessItems = [
    {
      path: '/events',
      icon: 'calendar',
      title: s.tile_events,
      sub: eventsCount > 0 ? `${eventsCount} ${s.events_count_suffix} · ${s.tile_events_sub}` : s.tile_events_sub,
    },
    {
      path: '/venues',
      icon: 'compass',
      title: s.tile_venues,
      sub: venuesCount > 0 ? `${venuesCount} · ${s.tile_venues_sub}` : s.tile_venues_sub,
    },
    {
      path: '/accommodation',
      icon: 'building',
      title: s.tile_accommodation,
      sub: s.tile_accommodation_sub,
    },
    {
      path: '/gallery',
      icon: 'image',
      title: s.tile_gallery,
      sub: s.tile_gallery_sub,
    },
    {
      path: '/lost-found',
      icon: 'package',
      title: s.tile_lost_found,
      sub: s.tile_lost_found_sub,
    },
    {
      path: '/committee',
      icon: 'users',
      title: s.tile_committee,
      sub: s.tile_committee_sub,
    },
    {
      path: '/rules-info',
      icon: 'gavel',
      title: s.tile_rules_info,
      sub: s.tile_rules_info_sub,
    },
    {
      path: '/about',
      icon: 'info',
      title: s.tile_about,
      sub: s.tile_about_sub,
    },
    {
      path: '/notices',
      icon: 'megaphone',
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
      title: s.tile_schedule,
      sub: savedCount > 0 ? `${savedCount} · ${s.tile_schedule_sub}` : s.tile_schedule_sub,
    },
    {
      path: '/settings',
      icon: 'settings',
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
              className: item.emergency ? 'quick-tile quick-tile-emergency' : 'quick-tile',
            },
            el(
              'div',
              { className: 'quick-tile-top' },
              el('span', { className: 'quick-tile-icon', 'aria-hidden': 'true' }, icon(item.icon, 20)),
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

  // Brochure + Install App side-by-side utility band (flat, hairline dividers only)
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

  // Official Messages — flat editorial rows separated by hairlines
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

  // Festival Contacts — hairline-divided rows (no nested red card-in-card)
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
