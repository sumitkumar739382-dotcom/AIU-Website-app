// Settings page renderer — flat editorial layout (Language, My Schedule, My Contingent, PWA Install, Privacy)
import { clear, downloadEventIcs, el, navigate } from '../utils.js';
import { formatDay } from '../i18n.js';
import { icon } from '../icons.js';
import { setLanguage, setMyContingent, state, strings, toggleSavedEvent } from '../store.js';
import {
  buildInstallCard,
  cardKeyActivate,
  closeModal,
  openModal,
  pageTopBar,
  sectionHeader,
  venueMapById,
} from './common.js';

export function renderSettings(container, rerender) {
  const s = strings();
  const venueMap = venueMapById();
  const savedEvents = state.events.filter((e) => state.prefs.savedEventIds.includes(e.id));
  const myContingent = state.contingents.find((c) => c.id === state.prefs.myContingentId);

  const openContingentPicker = () => {
    openModal(
      el(
        'div',
        { className: 'stack-sm' },
        el('h2', { className: 'card-heading', text: s.contingent_setting }),
        el(
          'button',
          {
            type: 'button',
            className: !state.prefs.myContingentId ? 'btn btn-primary btn-full' : 'btn btn-outline btn-full',
            onClick: () => {
              setMyContingent('');
              closeModal();
              rerender();
            },
          },
          s.not_selected,
        ),
        ...state.contingents.map((c) =>
          el(
            'button',
            {
              type: 'button',
              className: c.id === state.prefs.myContingentId ? 'btn btn-primary btn-full' : 'btn btn-outline btn-full',
              onClick: () => {
                setMyContingent(c.id);
                closeModal();
                rerender();
              },
            },
            `${c.universityName} (${c.state})`,
          ),
        ),
        el('button', { type: 'button', className: 'btn btn-ghost', onClick: () => closeModal() }, s.close_button),
      ),
      false,
      s.contingent_setting,
    );
  };

  const installBlock = buildInstallCard(rerender, true);

  const root = el(
    'div',
    { className: 'stack-lg' },
    pageTopBar(s.settings_title),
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
                {
                  className: 'editorial-row editorial-row-clickable row-between-wrap',
                  role: 'button',
                  tabIndex: 0,
                  onClick: () => navigate(`/events/${encodeURIComponent(ev.id)}`),
                  onKeydown: cardKeyActivate(() => navigate(`/events/${encodeURIComponent(ev.id)}`)),
                },
                el(
                  'div',
                  { className: 'flex-1 stack-xs' },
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
                  {
                    className: 'row-center',
                    onClick: (e) => e.stopPropagation(),
                  },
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
          { className: 'chip-row' },
          el('button', { type: 'button', className: state.prefs.lang === 'en' ? 'chip active' : 'chip', onClick: () => { setLanguage('en'); rerender(); } }, 'English'),
          el('button', { type: 'button', className: state.prefs.lang === 'hi' ? 'chip active' : 'chip', onClick: () => { setLanguage('hi'); rerender(); } }, 'हिन्दी'),
        ),
      ),
      el(
        'div',
        { className: 'stack-xs' },
        el('div', { className: 'font-bold', text: s.contingent_setting }),
        el(
          'div',
          {},
          el(
            'button',
            { type: 'button', className: 'btn btn-outline', onClick: openContingentPicker },
            myContingent ? `${myContingent.universityName} (${myContingent.state})` : s.not_selected,
          ),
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
