// Home page renderer — 12-colour Quick Access, artwork showcase, brochure, messages & contacts
import {
  clear,
  el,
  isCompetitionEvent,
  navigate,
  safeMailtoHref,
  safeTelHref,
  youtubeLiveEmbedUrl,
  youtubeWatchUrl,
} from '../utils.js';
import { OFFICIAL_MESSAGES } from '../static-content.js';
import { icon } from '../icons.js';
import { state, strings, unreadNoticeCount, youtubeLiveUrl } from '../store.js';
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
  root.appendChild(el('h1', { className: 'sr-only', text: s.welcome_title }));

  // 0. YouTube Live Stream Banner — automatically replaces the hero banner when set by Super Admin
  const rawLiveUrl = youtubeLiveUrl();
  const liveEmbedUrl = youtubeLiveEmbedUrl(rawLiveUrl);
  const liveWatchUrl = youtubeWatchUrl(rawLiveUrl);
  if (liveEmbedUrl) {
    root.appendChild(
      el(
        'section',
        { className: 'home-live-banner', 'aria-label': s.live_stream_title },
        el(
          'div',
          { className: 'home-live-header' },
          el(
            'div',
            { className: 'home-live-heading' },
            el(
              'span',
              { className: 'home-live-badge' },
              el('span', { className: 'home-live-dot', 'aria-hidden': 'true' }),
              s.live_stream_badge,
            ),
            el('h2', { className: 'home-live-title', text: s.live_stream_title }),
          ),
          liveWatchUrl
            ? el(
                'a',
                {
                  href: liveWatchUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: 'home-live-link',
                },
                s.live_stream_open_yt,
              )
            : null,
        ),
        el(
          'div',
          { className: 'home-live-frame-wrap' },
          el('iframe', {
            src: liveEmbedUrl,
            className: 'home-live-iframe',
            title: s.live_stream_title,
            allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
            allowfullscreen: '',
            referrerpolicy: 'strict-origin-when-cross-origin',
            loading: 'eager',
          }),
        ),
        el('p', { className: 'home-live-hint', text: s.live_stream_hint }),
      ),
    );
  }

  // 1. Quick Access grid — 12 destinations, each with a distinct festival colour & large icon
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
