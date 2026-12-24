// Home page renderer
import { clear, el, navigate, safeMailtoHref, safeTelHref } from '../utils.js';
import { icon } from '../icons.js';
import { OFFICIAL_MESSAGES } from '../static-content.js';
import { state, strings } from '../store.js';
import { cardKeyActivate, sectionHeader, triggerInstallPrompt } from './common.js';

export function renderHome(container, rerender) {
  const s = strings();
  const official = state.officialContent;
  const contacts = official?.contacts || [];

  const root = el('div', { className: 'stack-md' });

  // TEXT-ONLY hero directly below the responsive banner
  root.appendChild(
    el(
      'section',
      { className: 'hero-text' },
      el('span', { className: 'pill pill-saffron-solid', text: s.date_pill }),
      el('h1', { className: 'hero-banner-title', text: s.welcome_title }),
      el('p', { className: 'hero-banner-sub', text: s.welcome_desc }),
    ),
  );

  if (!state.isStandalone && (state.deferredInstallPrompt || state.isIos)) {
    root.appendChild(
      el(
        'section',
        { className: 'fest-card fest-card-secondary fest-card-pad row-between-wrap' },
        el(
          'div',
          { className: 'stack-xs flex-1' },
          el('div', { className: 'font-bold', text: s.install_card_title }),
          el('div', {
            className: 'text-sm muted-text',
            text: state.deferredInstallPrompt ? s.install_card_sub : s.ios_install_hint,
          }),
        ),
        state.deferredInstallPrompt
          ? el(
              'button',
              {
                type: 'button',
                className: 'btn btn-primary',
                onClick: () => triggerInstallPrompt(rerender),
              },
              icon('download', 16),
              s.install_app,
            )
          : null,
      ),
    );
  }

  const brochurePath = '/brochure/Kashi_Yuva_Mahotsav_2027_Brochure.pdf';
  root.appendChild(
    el(
      'section',
      { className: 'fest-card fest-card-primary fest-card-pad stack-sm' },
      el(
        'div',
        { className: 'row-start' },
        el('div', { className: 'quick-tile-icon' }, icon('file', 20)),
        el(
          'div',
          { className: 'flex-1 stack-xs' },
          el('h2', { className: 'card-heading', text: s.official_brochure_title }),
          el('p', { className: 'm-0 text-sm muted-text', text: s.official_brochure_sub }),
        ),
      ),
      el(
        'div',
        { className: 'row-wrap' },
        el(
          'a',
          {
            href: brochurePath,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn-primary',
          },
          icon('external', 16),
          s.view_brochure,
        ),
        el(
          'a',
          {
            href: brochurePath,
            download: 'Kashi_Yuva_Mahotsav_2027_Brochure.pdf',
            className: 'btn btn-outline',
          },
          icon('download', 16),
          s.download_brochure,
        ),
      ),
    ),
  );

  const tiles = [
    { path: '/events', icon: 'calendar', title: s.tile_events, sub: s.tile_events_sub },
    { path: '/venues', icon: 'compass', title: s.tile_venues, sub: s.tile_venues_sub },
    { path: '/notices', icon: 'megaphone', title: s.tile_notices, sub: s.tile_notices_sub },
    { path: '/gallery', icon: 'image', title: s.tile_gallery, sub: s.tile_gallery_sub },
    { path: '/lost-found', icon: 'package', title: s.tile_lost_found, sub: s.tile_lost_found_sub },
    { path: '/accommodation', icon: 'building', title: s.tile_accommodation, sub: s.tile_accommodation_sub },
    { path: '/messages', icon: 'message', title: s.tile_messages, sub: s.tile_messages_sub },
    { path: '/committee', icon: 'users', title: s.tile_committee, sub: s.tile_committee_sub },
    { path: '/rules-info', icon: 'gavel', title: s.tile_rules_info, sub: s.tile_rules_info_sub },
    { path: '/about', icon: 'info', title: s.tile_about, sub: s.tile_about_sub },
    { path: '/help', icon: 'phone', title: s.tile_emergency, sub: s.tile_emergency_sub, emergency: true },
    { path: '/settings', icon: 'settings', title: s.tile_settings, sub: s.tile_settings_sub },
  ];

  root.appendChild(
    el(
      'section',
      { className: 'stack-sm' },
      sectionHeader(s.quick_access),
      el(
        'div',
        { className: 'quick-grid' },
        ...tiles.map((t) =>
          el(
            'button',
            {
              type: 'button',
              className: t.emergency ? 'quick-tile quick-tile-emergency' : 'quick-tile',
              onClick: () => navigate(t.path),
            },
            el(
              'div',
              { className: 'quick-tile-top' },
              el('span', { className: 'quick-tile-icon' }, icon(t.icon, 20)),
              icon('chevronRight', 16),
            ),
            el(
              'div',
              {},
              el('p', { className: 'quick-tile-title', text: t.title }),
              el('p', { className: 'quick-tile-sub', text: t.sub }),
            ),
          ),
        ),
      ),
    ),
  );

  root.appendChild(
    el(
      'section',
      { className: 'stack-sm' },
      el(
        'div',
        { className: 'row-between' },
        sectionHeader(s.messages_title, 'message'),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-ghost btn-sm',
            onClick: () => navigate('/messages'),
          },
          s.view_details,
        ),
      ),
      el(
        'div',
        { className: 'grid-2' },
        ...OFFICIAL_MESSAGES.slice(0, 2).map((msg) =>
          el(
            'article',
            {
              className: 'fest-card fest-card-clickable fest-card-pad row-start',
              role: 'button',
              tabIndex: 0,
              onClick: () => navigate('/messages'),
              onKeydown: cardKeyActivate(() => navigate('/messages')),
            },
            el('img', {
              src: msg.photo,
              alt: msg.name,
              className: 'dignitary-photo',
              width: '80',
              height: '96',
              loading: 'lazy',
            }),
            el(
              'div',
              { className: 'flex-1 stack-xs' },
              el('h3', { className: 'card-subheading', text: msg.name }),
              el('div', { className: 'text-xs font-semibold text-primary', text: msg.designation }),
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

  if (contacts.length > 0) {
    root.appendChild(
      el(
        'section',
        { className: 'fest-card fest-card-alert fest-card-pad stack-sm' },
        el(
          'div',
          { className: 'row-start' },
          el('span', { className: 'icon-circle-alert' }, icon('phone', 18)),
          el(
            'div',
            { className: 'flex-1' },
            el('h2', { className: 'card-heading', text: s.emergency_banner_title }),
            el('p', { className: 'm-0 text-sm muted-text', text: s.emergency_bhu_title }),
          ),
        ),
        el(
          'div',
          { className: 'stack-sm' },
          ...contacts.map((c) =>
            el(
              'div',
              { className: 'fest-card fest-card-pad row-between-wrap' },
              el(
                'div',
                {},
                el('div', { className: 'font-bold', text: c.name }),
                el('div', { className: 'text-sm muted-text', text: c.role }),
                el('div', { className: 'text-sm font-semibold text-primary', text: c.phone || c.email || '' }),
              ),
              c.phone
                ? el(
                    'a',
                    { href: safeTelHref(c.phone), className: 'btn btn-danger btn-sm' },
                    icon('phone', 15),
                    s.call_now,
                  )
                : c.email
                  ? el(
                      'a',
                      {
                        href: safeMailtoHref(c.email, official?.festival?.brandName || s.welcome_title),
                        className: 'btn btn-outline btn-sm',
                      },
                      icon('mail', 15),
                      s.email_now,
                    )
                  : null,
            ),
          ),
        ),
        el(
          'div',
          {},
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              onClick: () => navigate('/help'),
            },
            s.emergency_bhu_title,
          ),
        ),
      ),
    );
  }

  clear(container);
  container.appendChild(root);
}
