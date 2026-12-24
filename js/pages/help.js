// Help page renderer (official contacts, BHU emergency, FAQ, staff link)
import { clear, el, navigate, safeMailtoHref, safeTelHref } from '../utils.js';
import { icon } from '../icons.js';
import { BHU_EMERGENCY_GROUPS, FAQ_ITEMS } from '../static-content.js';
import { state, strings } from '../store.js';
import { cardKeyActivate, pageTopBar, sectionHeader } from './common.js';

export function renderHelp(container) {
  const s = strings();
  const contacts = state.officialContent?.contacts || [];
  const faqs = FAQ_ITEMS[state.prefs.lang] || FAQ_ITEMS.en;

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.nav_help, false),
    el(
      'div',
      {
        className: 'fest-card fest-card-clickable fest-card-primary fest-card-pad row-between',
        role: 'button',
        tabIndex: 0,
        onClick: () => navigate('/settings'),
        onKeydown: cardKeyActivate(() => navigate('/settings')),
      },
      el(
        'div',
        { className: 'row-center' },
        icon('bookmarkCheck', 22, 'text-primary'),
        el(
          'div',
          {},
          el('div', { className: 'font-bold', text: s.settings_title }),
          el('div', { className: 'text-sm muted-text', text: s.tile_settings_sub }),
        ),
      ),
      icon('settings', 20, 'text-primary'),
    ),
    el(
      'div',
      { className: 'grid-2' },
      el('button', { type: 'button', className: 'btn btn-outline btn-full', onClick: () => navigate('/committee') }, icon('users', 16), s.tile_committee),
      el('button', { type: 'button', className: 'btn btn-outline btn-full', onClick: () => navigate('/rules-info') }, icon('gavel', 16), s.tile_rules_info),
      el('button', { type: 'button', className: 'btn btn-outline btn-full', onClick: () => navigate('/about') }, icon('info', 16), s.tile_about),
      el('button', { type: 'button', className: 'btn btn-outline btn-full', onClick: () => navigate('/accommodation') }, icon('building', 16), s.tile_accommodation),
    ),
    sectionHeader(s.emergency_contacts_title, 'alert'),
    el(
      'div',
      { className: 'stack-sm' },
      ...(contacts.length > 0
        ? contacts.map((c) =>
            el(
              'div',
              { className: 'fest-card fest-card-pad row-between-wrap' },
              el(
                'div',
                {},
                el('div', { className: 'font-bold', text: c.name }),
                el('div', { className: 'text-sm muted-text', text: c.role }),
                el('div', { className: 'text-sm font-semibold text-primary', text: c.phone || c.email || s.to_be_announced }),
              ),
              c.phone
                ? el('a', { href: safeTelHref(c.phone), className: 'btn btn-danger btn-sm' }, icon('phone', 15), s.call_now)
                : c.email
                  ? el(
                      'a',
                      { href: safeMailtoHref(c.email, s.welcome_title), className: 'btn btn-outline btn-sm' },
                      icon('mail', 15),
                      s.email_now,
                    )
                  : null,
            ),
          )
        : state.emergencyContacts.map((ec) =>
            el(
              'div',
              { className: 'fest-card fest-card-pad row-between-wrap' },
              el(
                'div',
                {},
                el('div', { className: 'font-bold', text: ec.label }),
                el('div', { className: 'text-danger font-semibold', text: ec.phone }),
              ),
              el('a', { href: safeTelHref(ec.phone), className: 'btn btn-danger btn-sm' }, icon('phone', 15), s.call_now),
            ),
          )),
    ),
    el(
      'section',
      { className: 'fest-card fest-card-alert fest-card-pad stack-sm' },
      sectionHeader(s.emergency_bhu_title, 'phone'),
      ...BHU_EMERGENCY_GROUPS.map((g) =>
        el(
          'div',
          { className: 'fest-card fest-card-pad stack-xs' },
          el('div', { className: 'font-bold text-sm', text: g.title }),
          el(
            'div',
            { className: 'chip-row' },
            ...g.phones.map((num) =>
              el('a', { href: safeTelHref(num), className: 'btn btn-danger btn-sm' }, icon('phone', 14), num),
            ),
          ),
        ),
      ),
    ),
    el(
      'section',
      { className: 'stack-sm' },
      sectionHeader(s.faq_title, 'help'),
      ...faqs.map((item) =>
        el(
          'details',
          { className: 'accordion-item' },
          el('summary', { className: 'accordion-summary' }, el('span', { text: item.q }), icon('chevronRight', 16)),
          el('div', { className: 'accordion-body text-sm leading-relaxed muted-text', text: item.a }),
        ),
      ),
    ),
    el(
      'div',
      { className: 'text-center mt-sm' },
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-ghost muted-text',
          onClick: () => navigate('/admin'),
        },
        icon('shield', 16),
        state.staff ? `${s.tile_admin} (${state.staff.role})` : s.staff_login_link,
      ),
    ),
  );
  clear(container);
  container.appendChild(root);
}
