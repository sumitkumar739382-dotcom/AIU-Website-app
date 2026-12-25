// Home page renderer — editorial BHU festival hierarchy (no repetitive card grid)
import { clear, el, isCompetitionEvent, navigate, safeMailtoHref, safeTelHref } from '../utils.js';
import { OFFICIAL_MESSAGES } from '../static-content.js';
import { state, strings } from '../store.js';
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

  // Tier 1: Primary destinations (Events, Venues, Schedule)
  const primaryItems = [
    {
      path: '/events',
      title: s.tile_events,
      meta: eventsCount > 0 ? `${eventsCount} ${s.events_count_suffix} · ${s.tile_events_sub}` : s.tile_events_sub,
    },
    {
      path: '/venues',
      title: s.tile_venues,
      meta: venuesCount > 0 ? `${venuesCount} · ${s.tile_venues_sub}` : s.tile_venues_sub,
    },
    {
      path: '/settings',
      title: s.tile_schedule,
      meta: savedCount > 0 ? `${savedCount} · ${s.tile_schedule_sub}` : s.tile_schedule_sub,
    },
  ];

  // Tier 2: Secondary destinations (Notices, Gallery, Stay, Lost & Found)
  const secondaryItems = [
    { path: '/notices', title: s.tile_notices, sub: s.tile_notices_sub },
    { path: '/gallery', title: s.tile_gallery, sub: s.tile_gallery_sub },
    { path: '/accommodation', title: s.tile_accommodation, sub: s.tile_accommodation_sub },
    { path: '/lost-found', title: s.tile_lost_found, sub: s.tile_lost_found_sub },
  ];

  // Tier 3: Simple text links for everything else
  const moreLinks = [
    { path: '/committee', label: s.tile_committee },
    { path: '/rules-info', label: s.tile_rules_info },
    { path: '/about', label: s.tile_about },
    { path: '/help', label: s.tile_emergency },
    { path: '/settings', label: s.tile_settings },
  ];

  root.appendChild(
    el(
      'section',
      { className: 'home-section', 'aria-label': s.quick_access },
      el(
        'div',
        { className: 'primary-nav-grid' },
        ...primaryItems.map((item, idx) =>
          el(
            'button',
            {
              type: 'button',
              className: idx === 0 ? 'primary-nav-item primary-nav-item-lead' : 'primary-nav-item',
              onClick: () => navigate(item.path),
            },
            el('span', { className: 'primary-nav-title', text: item.title }),
            el('span', { className: 'primary-nav-meta', text: item.meta }),
          ),
        ),
      ),
      el(
        'div',
        { className: 'secondary-nav-grid' },
        ...secondaryItems.map((item) =>
          el(
            'button',
            {
              type: 'button',
              className: 'secondary-nav-item',
              onClick: () => navigate(item.path),
            },
            el('span', { className: 'secondary-nav-title', text: item.title }),
            el('span', { className: 'secondary-nav-sub', text: item.sub }),
          ),
        ),
      ),
      el(
        'div',
        { className: 'more-links-row' },
        el('span', { className: 'more-links-label', text: s.more_links_heading }),
        el(
          'nav',
          { className: 'more-links-list', 'aria-label': s.more_links_heading },
          ...moreLinks.map((lnk) =>
            el('a', { href: lnk.path, className: 'more-link-item', text: lnk.label }),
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
