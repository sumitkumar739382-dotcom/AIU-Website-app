// Help page renderer — flat hairline-divided contacts, emergency numbers, FAQ, and staff link
import { clear, el, navigate, safeMailtoHref, safeTelHref } from '../utils.js';
import { icon } from '../icons.js';
import { BHU_EMERGENCY_GROUPS, FAQ_ITEMS } from '../static-content.js';
import { state, strings } from '../store.js';
import { pageTopBar, sectionHeader } from './common.js';

export function renderHelp(container) {
  const s = strings();
  const contacts = state.officialContent?.contacts || [];
  const faqs = FAQ_ITEMS[state.prefs.lang] || FAQ_ITEMS.en;

  const quickLinks = [
    { path: '/settings', label: s.settings_title },
    { path: '/committee', label: s.tile_committee },
    { path: '/rules-info', label: s.tile_rules_info },
    { path: '/about', label: s.tile_about },
    { path: '/accommodation', label: s.tile_accommodation },
  ];

  const root = el(
    'div',
    { className: 'stack-lg' },
    pageTopBar(s.nav_help, false),
    el(
      'nav',
      { className: 'more-links-list', 'aria-label': s.more_links_heading },
      ...quickLinks.map((lnk) =>
        el('a', { href: lnk.path, className: 'more-link-item', text: lnk.label }),
      ),
    ),
    el(
      'section',
      { className: 'editorial-section stack-sm' },
      sectionHeader(s.emergency_contacts_title),
      el(
        'div',
        { className: 'editorial-list' },
        ...(contacts.length > 0
          ? contacts.map((c) =>
              el(
                'div',
                { className: 'editorial-row stack-xs' },
                el(
                  'div',
                  { className: 'stack-xs' },
                  el('div', { className: 'font-bold', text: c.name }),
                  el('div', {
                    className: 'text-sm muted-text',
                    text: [c.role, c.phone || c.email || s.to_be_announced].filter(Boolean).join(' · '),
                  }),
                ),
                c.phone
                  ? el('div', { className: 'row-wrap' }, el('a', { href: safeTelHref(c.phone), className: 'btn btn-danger btn-sm' }, s.call_now))
                  : c.email
                    ? el(
                        'div',
                        { className: 'row-wrap' },
                        el(
                          'a',
                          { href: safeMailtoHref(c.email, s.welcome_title), className: 'btn btn-outline btn-sm' },
                          s.email_now,
                        ),
                      )
                    : null,
              ),
            )
          : state.emergencyContacts.map((ec) =>
              el(
                'div',
                { className: 'editorial-row stack-xs' },
                el(
                  'div',
                  { className: 'stack-xs' },
                  el('div', { className: 'font-bold', text: ec.label }),
                  el('div', { className: 'text-danger font-semibold text-sm', text: ec.phone }),
                ),
                el('div', { className: 'row-wrap' }, el('a', { href: safeTelHref(ec.phone), className: 'btn btn-danger btn-sm' }, s.call_now)),
              ),
            )),
      ),
    ),
    el(
      'section',
      { className: 'editorial-section stack-sm' },
      sectionHeader(s.emergency_bhu_title),
      el(
        'div',
        { className: 'editorial-list' },
        ...BHU_EMERGENCY_GROUPS.map((g) =>
          el(
            'div',
            { className: 'editorial-row stack-xs' },
            el('div', { className: 'font-bold text-sm', text: g.title }),
            el(
              'div',
              { className: 'row-wrap' },
              ...g.phones.map((num) =>
                el('a', { href: safeTelHref(num), className: 'btn btn-outline btn-sm emergency-num-link' }, num),
              ),
            ),
          ),
        ),
      ),
    ),
    el(
      'section',
      { className: 'editorial-section stack-sm' },
      sectionHeader(s.faq_title),
      el(
        'div',
        { className: 'editorial-list' },
        ...faqs.map((item) =>
          el(
            'details',
            { className: 'accordion-item' },
            el('summary', { className: 'accordion-summary' }, el('span', { text: item.q }), icon('chevronRight', 16)),
            el('div', { className: 'accordion-body text-sm leading-relaxed muted-text prose-measure', text: item.a }),
          ),
        ),
      ),
    ),
    el(
      'div',
      { className: 'editorial-section' },
      el(
        'button',
        {
          type: 'button',
          className: 'text-link text-sm',
          onClick: () => navigate('/admin'),
        },
        state.staff ? `${s.tile_admin} (${state.staff.role})` : s.staff_login_link,
      ),
    ),
  );
  clear(container);
  container.appendChild(root);
}
