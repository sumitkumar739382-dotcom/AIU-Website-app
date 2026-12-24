// Settings page renderer (Language, My Schedule, My Contingent, PWA Install, Privacy)
import { clear, downloadEventIcs, el, navigate } from '../utils.js';
import { formatDay } from '../i18n.js';
import { icon } from '../icons.js';
import { setLanguage, setMyContingent, state, strings, toggleSavedEvent } from '../store.js';
import {
  cardKeyActivate,
  closeModal,
  openModal,
  pageTopBar,
  sectionHeader,
  triggerInstallPrompt,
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

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.settings_title),
    sectionHeader(s.my_schedule_title, 'bookmarkCheck', savedEvents.length > 0 ? String(savedEvents.length) : ''),
    savedEvents.length === 0
      ? el('div', { className: 'fest-card fest-card-muted fest-card-pad text-sm muted-text', text: s.no_saved_events })
      : el(
          'div',
          { className: 'stack-sm' },
          ...savedEvents.map((ev) => {
            const vName = venueMap.get(ev.venueId)?.name || s.to_be_announced;
            return el(
              'div',
              {
                className: 'fest-card fest-card-clickable fest-card-pad row-between-wrap',
                role: 'button',
                tabIndex: 0,
                onClick: () => navigate(`/events/${encodeURIComponent(ev.id)}`),
                onKeydown: cardKeyActivate(() => navigate(`/events/${encodeURIComponent(ev.id)}`)),
              },
              el(
                'div',
                { className: 'flex-1 stack-xs' },
                el('div', { className: 'font-bold', text: ev.title }),
                el('div', {
                  className: 'text-sm muted-text',
                  text: ev.day > 0 ? `${formatDay(state.prefs.lang, ev.day)} • ${ev.startTime || s.to_be_announced} • ${vName}` : `${s.to_be_announced} • ${vName}`,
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
                    'aria-label': s.removed_from_schedule,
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
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-md' },
      el(
        'div',
        { className: 'stack-sm' },
        el('div', { className: 'font-bold', text: s.language_setting }),
        el(
          'div',
          { className: 'chip-row' },
          el('button', { type: 'button', className: state.prefs.lang === 'en' ? 'chip active' : 'chip', onClick: () => { setLanguage('en'); rerender(); } }, 'English'),
          el('button', { type: 'button', className: state.prefs.lang === 'hi' ? 'chip active' : 'chip', onClick: () => { setLanguage('hi'); rerender(); } }, 'हिन्दी'),
        ),
      ),
      el('div', { className: 'divider' }),
      el(
        'div',
        { className: 'stack-sm' },
        el('div', { className: 'font-bold', text: s.contingent_setting }),
        el(
          'button',
          { type: 'button', className: 'btn btn-outline btn-full', onClick: openContingentPicker },
          myContingent ? `${myContingent.universityName} (${myContingent.state})` : s.not_selected,
        ),
      ),
    ),
    !state.isStandalone && (state.deferredInstallPrompt || state.isIos)
      ? el(
          'section',
          { className: 'fest-card fest-card-secondary fest-card-pad stack-sm' },
          el('div', { className: 'font-bold', text: s.install_card_title }),
          el('p', { className: 'm-0 text-sm muted-text', text: state.deferredInstallPrompt ? s.install_card_sub : s.ios_install_hint }),
          state.deferredInstallPrompt
            ? el('button', { type: 'button', className: 'btn btn-primary', onClick: () => triggerInstallPrompt(rerender) }, icon('download', 16), s.install_app)
            : null,
        )
      : null,
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-xs' },
      el('a', { href: '/privacy.html', className: 'btn btn-ghost btn-ghost-start' }, icon('shield', 18), s.privacy_policy_title),
      el('div', { className: 'divider' }),
      el('button', { type: 'button', className: 'btn btn-ghost btn-ghost-start', onClick: () => navigate('/about') }, icon('info', 18), s.about_festival_title),
      el('div', { className: 'divider' }),
      el('button', { type: 'button', className: 'btn btn-ghost btn-ghost-start', onClick: () => navigate('/admin') }, icon('shield', 18), state.staff ? s.tile_admin : s.staff_login_link),
    ),
  );
  clear(container);
  container.appendChild(root);
}
