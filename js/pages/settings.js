// Settings page renderer — flat editorial layout (Language, My Schedule, PWA Install, Privacy)
import { clear, downloadEventIcs, el } from '../utils.js';
import { formatDay } from '../i18n.js';
import { icon } from '../icons.js';
import { setLanguage, state, strings, toggleSavedEvent } from '../store.js';
import {
  buildInstallCard,
  pageBanner,
  sectionHeader,
  venueMapById,
} from './common.js';

export function renderSettings(container, rerender) {
  const s = strings();
  const venueMap = venueMapById();
  const savedEvents = state.events.filter((e) => state.prefs.savedEventIds.includes(e.id));

  const installBlock = buildInstallCard(rerender, true);

  const root = el(
    'div',
    { className: 'stack-lg' },
    pageBanner({
      title: s.settings_title,
      subtitle: s.settings_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_cultural_music_dance.webp',
      tone: 'ganga',
      showBack: true,
    }),
    el(
      'section',
      { className: 'editorial-section stack-sm' },
      sectionHeader(s.my_schedule_title, '', savedEvents.length > 0 ? String(savedEvents.length) : ''),
      savedEvents.length === 0
        ? el('p', { className: 'm-0 text-sm muted-text', text: s.no_saved_events })
        : el(
            'div',
            { className: 'editorial-list' },
            ...savedEvents.map((ev) => {
              const vName = venueMap.get(ev.venueId)?.name || s.to_be_announced;
              return el(
                'div',
                { className: 'editorial-row row-between-wrap' },
                el(
                  'a',
                  {
                    href: `/events/${encodeURIComponent(ev.id)}`,
                    className: 'row-hit-link flex-1 stack-xs',
                  },
                  el('div', { className: 'font-bold', text: state.prefs.lang === 'hi' && ev.hindiName ? ev.hindiName : ev.title }),
                  el('div', {
                    className: 'meta-line',
                    text: ev.day > 0
                      ? [formatDay(state.prefs.lang, ev.day), ev.startTime || s.to_be_announced, vName].join(' · ')
                      : [s.to_be_announced, vName].join(' · '),
                  }),
                ),
                el(
                  'div',
                  { className: 'row-center' },
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'icon-btn',
                      'aria-label': s.add_to_calendar,
                      onClick: () => downloadEventIcs(ev, vName),
                    },
                    icon('calendar', 18),
                  ),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'icon-btn',
                      'aria-label': s.remove_from_schedule,
                      onClick: () => {
                        toggleSavedEvent(ev.id);
                        rerender();
                      },
                    },
                    icon('trash', 18),
                  ),
                ),
              );
            }),
          ),
    ),
    el(
      'section',
      { className: 'editorial-section stack-md' },
      el(
        'div',
        { className: 'stack-xs' },
        el('div', { className: 'font-bold', text: s.language_setting }),
        el(
          'div',
          { className: 'chip-row', role: 'group', 'aria-label': s.language_setting },
          el('button', { type: 'button', className: state.prefs.lang === 'en' ? 'chip active' : 'chip', 'aria-pressed': state.prefs.lang === 'en' ? 'true' : 'false', onClick: () => { setLanguage('en'); rerender(); } }, 'English'),
          el('button', { type: 'button', className: state.prefs.lang === 'hi' ? 'chip active' : 'chip', 'aria-pressed': state.prefs.lang === 'hi' ? 'true' : 'false', onClick: () => { setLanguage('hi'); rerender(); } }, 'हिन्दी'),
        ),
      ),
    ),
    installBlock ? el('section', { className: 'editorial-section' }, installBlock) : null,
    el(
      'section',
      { className: 'editorial-section' },
      el(
        'nav',
        { className: 'more-links-list', 'aria-label': s.more_links_heading },
        el('a', { href: '/privacy.html', className: 'more-link-item', text: s.privacy_policy_title }),
        el('a', { href: '/about', className: 'more-link-item', text: s.about_festival_title }),
        el('a', { href: '/admin', className: 'more-link-item', text: state.staff ? s.tile_admin : s.staff_login_link }),
      ),
    ),
  );
  clear(container);
  container.appendChild(root);
}
