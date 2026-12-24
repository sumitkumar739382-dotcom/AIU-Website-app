// Events list and event detail page renderers
import {
  clear,
  DAY_DATES,
  downloadEventIcs,
  el,
  formatBrochureTiming,
  navigate,
  safeTelHref,
} from '../utils.js';
import { formatDay, formatDuration } from '../i18n.js';
import { icon } from '../icons.js';
import { showToast, state, strings, toggleSavedEvent } from '../store.js';
import {
  cardKeyActivate,
  infoLine,
  pageTopBar,
  renderBreadcrumb,
  sectionHeader,
  venueMapById,
} from './common.js';

const ui = {
  eventSearch: '',
  eventCategory: 'All',
  eventDay: 0,
  eventSavedOnly: false,
};

function renderEventListCards(host, list, venueMap, savedSet, s, rerender) {
  clear(host);
  if (list.length === 0) {
    host.appendChild(
      el(
        'div',
        { className: 'fest-card fest-card-muted fest-card-pad empty-state' },
        el('p', { className: 'muted-text m-0', text: s.empty_results }),
      ),
    );
    return;
  }
  list.forEach((ev) => {
    const venueName = venueMap.get(ev.venueId)?.name || s.to_be_announced;
    const isSaved = savedSet.has(ev.id);
    const scheduleLabel =
      ev.day > 0
        ? `${formatDay(state.prefs.lang, ev.day)} (${DAY_DATES[ev.day] || ''}) • ${ev.startTime || s.to_be_announced}`
        : s.to_be_announced;
    host.appendChild(
      el(
        'article',
        {
          className: 'fest-card fest-card-clickable fest-card-pad stack-sm',
          role: 'button',
          tabIndex: 0,
          onClick: () => navigate(`/events/${encodeURIComponent(ev.id)}`),
          onKeydown: cardKeyActivate(() => navigate(`/events/${encodeURIComponent(ev.id)}`)),
        },
        el(
          'div',
          { className: 'row-between' },
          el('span', { className: 'pill pill-secondary', text: ev.category }),
          el(
            'button',
            {
              type: 'button',
              className: 'icon-btn',
              'aria-label': isSaved ? s.saved_in_schedule : s.save_to_schedule,
              onClick: (e) => {
                e.stopPropagation();
                toggleSavedEvent(ev.id);
                rerender();
              },
            },
            icon(isSaved ? 'bookmarkCheck' : 'bookmark', 18, isSaved ? 'text-primary' : ''),
          ),
        ),
        el(
          'div',
          { className: 'stack-xs' },
          el('h2', { className: 'card-heading', text: state.prefs.lang === 'hi' && ev.hindiName ? ev.hindiName : ev.title }),
          ev.hindiName && state.prefs.lang !== 'hi'
            ? el('div', { className: 'text-sm text-primary font-semibold', text: ev.hindiName })
            : null,
        ),
        el(
          'div',
          { className: 'stack-xs text-sm muted-text' },
          el('div', { className: 'row-center' }, icon('clock', 14), scheduleLabel),
          el('div', { className: 'row-center' }, icon('pin', 14), venueName),
        ),
        el(
          'div',
          { className: 'row-between text-xs muted-text' },
          el('span', { text: formatBrochureTiming(ev, s.to_be_announced) }),
          el('span', { className: 'text-primary font-bold', text: s.view_details }),
        ),
      ),
    );
  });
}

export function renderEvents(container, rerender) {
  const s = strings();
  const venueMap = venueMapById();
  const savedSet = new Set(state.prefs.savedEventIds);

  const categories = ['All', ...Array.from(new Set(state.events.map((e) => e.category).filter(Boolean)))];
  const days = [1, 2, 3, 4, 5];

  function filteredEvents() {
    const query = ui.eventSearch.trim().toLowerCase();
    return state.events.filter((ev) => {
      if (ui.eventCategory !== 'All' && ev.category !== ui.eventCategory) return false;
      if (ui.eventDay > 0 && ev.day !== ui.eventDay) return false;
      if (ui.eventSavedOnly && !savedSet.has(ev.id)) return false;
      if (!query) return true;
      const vName = venueMap.get(ev.venueId)?.name || '';
      const hay = `${ev.title} ${ev.hindiName} ${ev.category} ${ev.description} ${ev.rules} ${ev.judgingCriteria} ${vName}`.toLowerCase();
      return hay.includes(query);
    });
  }

  const listHost = el('div', { className: 'grid-2' });
  renderEventListCards(listHost, filteredEvents(), venueMap, savedSet, s, rerender);

  const searchInput = el('input', {
    id: 'events-search-input',
    type: 'search',
    className: 'input-field',
    placeholder: s.search_events,
    value: ui.eventSearch,
    'aria-label': s.search_events,
    onInput: (e) => {
      ui.eventSearch = e.target.value;
      renderEventListCards(listHost, filteredEvents(), venueMap, savedSet, s, rerender);
    },
  });

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.nav_events, false),
    el(
      'div',
      { className: 'search-box' },
      el('label', { htmlFor: 'events-search-input', className: 'sr-only', text: s.search_events }),
      el('span', { className: 'search-box-icon' }, icon('search', 18)),
      searchInput,
    ),
    el(
      'div',
      { className: 'chip-row' },
      ...categories.map((cat) =>
        el(
          'button',
          {
            type: 'button',
            className: ui.eventCategory === cat ? 'chip active' : 'chip',
            onClick: () => {
              ui.eventCategory = cat;
              rerender();
            },
          },
          cat === 'All' ? s.all_categories : cat,
        ),
      ),
      el(
        'button',
        {
          type: 'button',
          className: ui.eventSavedOnly ? 'chip active' : 'chip',
          onClick: () => {
            ui.eventSavedOnly = !ui.eventSavedOnly;
            rerender();
          },
        },
        icon('bookmarkCheck', 15),
        `${s.tile_schedule} (${savedSet.size})`,
      ),
    ),
    el(
      'div',
      { className: 'chip-row' },
      el(
        'button',
        {
          type: 'button',
          className: ui.eventDay === 0 ? 'chip active' : 'chip',
          onClick: () => {
            ui.eventDay = 0;
            rerender();
          },
        },
        s.all_days,
      ),
      ...days.map((d) =>
        el(
          'button',
          {
            type: 'button',
            className: ui.eventDay === d ? 'chip active' : 'chip',
            onClick: () => {
              ui.eventDay = d;
              rerender();
            },
          },
          `${formatDay(state.prefs.lang, d)} • ${DAY_DATES[d].slice(0, 5)}`,
        ),
      ),
    ),
    listHost,
  );

  clear(container);
  container.appendChild(root);
}

export function renderEventDetail(container, eventId, rerender) {
  const s = strings();
  const ev = state.events.find((e) => e.id === eventId);
  if (!ev) {
    clear(container);
    container.appendChild(
      el(
        'div',
        { className: 'stack-md' },
        pageTopBar(s.nav_events),
        el(
          'div',
          { className: 'fest-card fest-card-pad empty-state stack-sm' },
          el('p', { className: 'muted-text m-0', text: s.empty_results }),
          el('button', { type: 'button', className: 'btn btn-primary', onClick: () => navigate('/events') }, s.nav_events),
        ),
      ),
    );
    return;
  }

  const venue = venueMapById().get(ev.venueId);
  const venueName = venue?.name || s.to_be_announced;
  const isSaved = state.prefs.savedEventIds.includes(ev.id);
  const performers = state.performersByEvent[ev.id] || [];

  const scheduleStr =
    ev.day > 0
      ? `${formatDay(state.prefs.lang, ev.day)} (${DAY_DATES[ev.day] || ''}) • ${ev.startTime || s.to_be_announced}`
      : s.schedule_publish_soon;

  const root = el(
    'div',
    { className: 'stack-md' },
    renderBreadcrumb([
      { label: s.nav_home, href: '/' },
      { label: s.nav_events, href: '/events' },
      { label: ev.title },
    ]),
    pageTopBar(ev.title),
    el(
      'div',
      { className: 'fest-card fest-card-primary fest-card-pad stack-sm' },
      el(
        'div',
        { className: 'row-wrap' },
        el('span', { className: 'pill pill-saffron-solid', text: ev.category }),
        el('span', { className: 'pill pill-secondary', text: formatBrochureTiming(ev, s.to_be_announced) }),
      ),
      el('h2', { className: 'card-heading-display', text: ev.title }),
      ev.hindiName ? el('div', { className: 'text-primary font-bold', text: ev.hindiName }) : null,
      el('div', { className: 'row-center text-sm' }, icon('clock', 16), scheduleStr),
      venue
        ? el(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost btn-ghost-start',
              onClick: () => navigate(`/venues/${encodeURIComponent(venue.id)}`),
            },
            icon('pin', 16),
            `${s.venue_heading}: ${venue.name}`,
          )
        : el('div', { className: 'row-center text-sm muted-text' }, icon('pin', 16), `${s.venue_heading}: ${s.to_be_announced}`),
      el(
        'div',
        { className: 'row-wrap' },
        el(
          'button',
          {
            type: 'button',
            className: isSaved ? 'btn btn-secondary' : 'btn btn-primary',
            onClick: () => {
              toggleSavedEvent(ev.id);
              rerender();
            },
          },
          icon(isSaved ? 'bookmarkCheck' : 'bookmark', 16),
          isSaved ? s.saved_in_schedule : s.save_to_schedule,
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-outline',
            onClick: () => {
              downloadEventIcs(ev, venueName);
              showToast(s.add_to_calendar, 'success');
            },
          },
          icon('calendar', 16),
          s.add_to_calendar,
        ),
      ),
      el('div', { className: 'text-xs muted-text', text: s.reminder_note }),
    ),
    ev.description
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-xs' },
          sectionHeader(s.view_details, 'info'),
          el('p', { className: 'm-0 leading-relaxed pre-wrap', text: ev.description }),
        )
      : null,
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader(s.participation_heading, 'users'),
      el(
        'div',
        { className: 'grid-2' },
        infoLine('Max Participants', ev.maxParticipants > 0 ? String(ev.maxParticipants) : s.to_be_announced),
        infoLine('Max Accompanists', ev.maxAccompanists > 0 ? String(ev.maxAccompanists) : '0'),
        infoLine('Max Total on Stage', ev.maxTotal > 0 ? String(ev.maxTotal) : s.to_be_announced),
        infoLine('Entries / University', ev.entriesPerUniversity > 0 ? String(ev.entriesPerUniversity) : '1'),
        infoLine('Time Allowed', formatBrochureTiming(ev, s.to_be_announced)),
        infoLine('Stage Setup Time', ev.setupMinutes != null ? formatDuration(state.prefs.lang, ev.setupMinutes) : s.to_be_announced),
      ),
    ),
    ev.rules
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-xs' },
          sectionHeader(s.rules_heading, 'gavel'),
          el('div', { className: 'pre-wrap leading-relaxed', text: ev.rules }),
        )
      : null,
    ev.judgingCriteria
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-xs' },
          sectionHeader(s.judging_heading, 'check'),
          el('div', { className: 'pre-wrap leading-relaxed', text: ev.judgingCriteria }),
        )
      : null,
    el(
      'section',
      { className: 'fest-card fest-card-pad row-start' },
      icon('user', 18, 'text-primary'),
      el(
        'div',
        {},
        el('div', { className: 'text-xs font-bold text-primary', text: s.coordinator_heading }),
        el('div', { className: 'font-bold', text: ev.coordinatorName || s.to_be_announced }),
        ev.coordinatorPhone
          ? el(
              'a',
              { href: safeTelHref(ev.coordinatorPhone), className: 'text-sm text-primary font-semibold' },
              ev.coordinatorPhone,
            )
          : null,
      ),
    ),
    performers.length > 0
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader(s.program_schedule_heading, 'clock', String(performers.length)),
          el(
            'div',
            { className: 'stack-sm' },
            ...performers.map((p) =>
              el(
                'div',
                { className: 'fest-card fest-card-pad row-between-wrap' },
                el(
                  'div',
                  { className: 'row-center flex-1' },
                  el('span', {
                    className: p.status === 'live' ? 'order-circle order-circle-live' : 'order-circle',
                    text: String(p.order),
                  }),
                  el(
                    'div',
                    {},
                    el('div', { className: 'font-bold', text: p.name || p.university || s.to_be_announced }),
                    p.university ? el('div', { className: 'text-sm muted-text', text: p.university }) : null,
                  ),
                ),
                el(
                  'span',
                  {
                    className: p.status === 'live' ? 'pill pill-saffron-solid' : 'pill pill-neutral',
                    text: p.status === 'live' ? s.status_live : p.status === 'done' ? s.status_done : s.status_upcoming,
                  },
                ),
              ),
            ),
          ),
        )
      : null,
  );

  clear(container);
  container.appendChild(root);
}
