// Help page renderer — bold banner, compact contact cards with round call/email buttons, emergency numbers & FAQ
import { clear, el, navigate, safeMailtoHref, safeTelHref } from '../utils.js';
import { icon } from '../icons.js';
import { BHU_EMERGENCY_GROUPS, FAQ_ITEMS } from '../static-content.js';
import { state, strings } from '../store.js';
import { pageBanner, sectionHeader } from './common.js';

function getInitials(name) {
  const words = String(name || '')
    .replace(/^(prof\.|dr\.|shri|smt\.|mr\.|ms\.|mrs\.)\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'KY';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function renderHelp(container) {
  const s = strings();
  const contacts = state.officialContent?.contacts || [];
  const faqs = FAQ_ITEMS[state.prefs.lang] || FAQ_ITEMS.en;

  const quickLinks = [
    { path: '/settings', label: s.settings_title, icon: 'settings' },
    { path: '/committee', label: s.tile_committee, icon: 'users' },
    { path: '/rules-info', label: s.tile_rules_info, icon: 'gavel' },
    { path: '/about', label: s.tile_about, icon: 'info' },
    { path: '/accommodation', label: s.tile_accommodation, icon: 'building' },
  ];

  const root = el(
    'div',
    { className: 'stack-lg' },
    pageBanner({
      title: s.nav_help,
      subtitle: s.help_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_bhu_hero_banner.webp',
      tone: 'maroon',
    }),
    el(
      'nav',
      { className: 'help-quick-nav', 'aria-label': s.more_links_heading },
      ...quickLinks.map((lnk) =>
        el(
          'a',
          { href: lnk.path, className: 'help-quick-link' },
          icon(lnk.icon, 16),
          el('span', { text: lnk.label }),
        ),
      ),
    ),
    el(
      'section',
      { className: 'stack-sm' },
      sectionHeader(s.emergency_contacts_title),
      el(
        'div',
        { className: 'contact-cards-grid' },
        ...(contacts.length > 0
          ? contacts.map((c) => {
              const callHref = c.phone ? safeTelHref(c.phone) : '';
              const mailHref = c.email ? safeMailtoHref(c.email, s.welcome_title) : '';
              return el(
                'article',
                { className: 'contact-card' },
                el('div', { className: 'contact-avatar', 'aria-hidden': 'true', text: getInitials(c.name) }),
                el(
                  'div',
                  { className: 'contact-card-info' },
                  el('h3', { className: 'contact-card-name', text: c.name }),
                  c.role ? el('div', { className: 'contact-card-role', text: c.role }) : null,
                  el('div', {
                    className: 'contact-card-detail',
                    text: c.phone || c.email || s.to_be_announced,
                  }),
                ),
                callHref || mailHref
                  ? el(
                      'div',
                      { className: 'contact-card-actions' },
                      callHref
                        ? el(
                            'a',
                            {
                              href: callHref,
                              className: 'contact-round-btn contact-round-call',
                              'aria-label': `${s.call_now}: ${c.name}`,
                              title: s.call_now,
                            },
                            icon('phone', 18),
                          )
                        : null,
                      mailHref
                        ? el(
                            'a',
                            {
                              href: mailHref,
                              className: 'contact-round-btn contact-round-mail',
                              'aria-label': `${s.email_now}: ${c.name}`,
                              title: s.email_now,
                            },
                            icon('mail', 18),
                          )
                        : null,
                    )
                  : null,
              );
            })
          : state.emergencyContacts.map((ec) =>
              el(
                'article',
                { className: 'contact-card' },
                el('div', { className: 'contact-avatar contact-avatar-alert', 'aria-hidden': 'true' }, icon('shield', 18)),
                el(
                  'div',
                  { className: 'contact-card-info' },
                  el('h3', { className: 'contact-card-name', text: ec.label }),
                  el('div', { className: 'contact-card-detail text-danger font-semibold', text: ec.phone }),
                ),
                el(
                  'div',
                  { className: 'contact-card-actions' },
                  el(
                    'a',
                    {
                      href: safeTelHref(ec.phone),
                      className: 'contact-round-btn contact-round-call',
                      'aria-label': `${s.call_now}: ${ec.label}`,
                      title: s.call_now,
                    },
                    icon('phone', 18),
                  ),
                ),
              ),
            )),
      ),
    ),
    el(
      'section',
      { className: 'stack-sm' },
      sectionHeader(s.emergency_bhu_title),
      el(
        'div',
        { className: 'contact-cards-grid' },
        ...BHU_EMERGENCY_GROUPS.map((g) =>
          el(
            'article',
            { className: 'contact-card contact-card-group' },
            el(
              'div',
              { className: 'contact-card-info' },
              el('h3', { className: 'contact-card-name', text: g.title }),
              el(
                'div',
                { className: 'row-wrap mt-sm' },
                ...g.phones.map((num) =>
                  el(
                    'a',
                    { href: safeTelHref(num), className: 'btn btn-outline btn-sm emergency-num-link' },
                    icon('phone', 14),
                    num,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
    el(
      'section',
      { className: 'stack-sm' },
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
