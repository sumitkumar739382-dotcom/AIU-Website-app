// Events list and event detail page renderers
import {
  categorySlug,
  clear,
  downloadEventIcs,
  el,
  EVENT_CATEGORIES,
  formatBrochureTiming,
  formatEventDate,
  isCompetitionEvent,
  navigate,
  safeTelHref,
} from '../utils.js';
import { formatCategory, formatDay, formatDuration } from '../i18n.js';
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
        { className: 'empty-state-flat' },
        el('p', { className: 'muted-text m-0', text: s.empty_results }),
      ),
    );
    return;
  }
  list.forEach((ev) => {
    const venueName = venueMap.get(ev.venueId)?.name || s.to_be_announced;
    const isSaved = savedSet.has(ev.id);
    const dateLabel = ev.day > 0 ? formatEventDate(ev.day, state.prefs.lang) : '';
    const dayText =
      ev.day > 0
        ? `${formatDay(state.prefs.lang, ev.day)}${dateLabel ? ` (${dateLabel})` : ''}`
        : s.to_be_announced;
    const timeText = ev.startTime || s.to_be_announced;
    const catLabel = formatCategory(state.prefs.lang, ev.category);
    const catSlug = categorySlug(ev.category);
    const tailMetaParts = [dayText, timeText, venueName].filter(Boolean);
    const durationText = isCompetitionEvent(ev) ? formatBrochureTiming(ev, '') : '';

    host.appendChild(
      el(
        'article',
        {
          className: 'editorial-row editorial-row-clickable stack-xs',
          role: 'button',
          tabIndex: 0,
          onClick: () => navigate(`/events/${encodeURIComponent(ev.id)}`),
          onKeydown: cardKeyActivate(() => navigate(`/events/${encodeURIComponent(ev.id)}`)),
        },
        el(
          'div',
          { className: 'row-between' },
          el(
            'div',
            { className: 'meta-line' },
            catLabel
              ? el('span', {
                  className: catSlug ? `cat-label cat-label-${catSlug}` : 'cat-label',
                  text: catLabel,
                })
              : null,
            catLabel && tailMetaParts.length > 0 ? ' · ' : null,
            tailMetaParts.join(' · '),
          ),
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
        el('h2', { className: 'card-heading', text: state.prefs.lang === 'hi' && ev.hindiName ? ev.hindiName : ev.title }),
        ev.hindiName && state.prefs.lang !== 'hi'
          ? el('div', { className: 'text-sm text-primary font-semibold', text: ev.hindiName })
          : null,
        el(
          'div',
          { className: 'row-between-wrap text-xs muted-text' },
          durationText ? el('span', { text: durationText }) : null,
          el('span', { className: 'text-link', text: s.view_details }),
        ),
      ),
    );
  });
}

export function renderEvents(container, rerender) {
  const s = strings();
  const venueMap = venueMapById();
  const savedSet = new Set(state.prefs.savedEventIds);

  const extraCategories = Array.from(
    new Set(state.events.map((e) => e.category).filter((c) => c && !EVENT_CATEGORIES.includes(c))),
  );
  const categories = ['All', ...EVENT_CATEGORIES, ...extraCategories];
  const days = [1, 2, 3, 4, 5];

  function filteredEvents() {
    const query = ui.eventSearch.trim().toLowerCase();
    return state.events.filter((ev) => {
      if (ui.eventCategory !== 'All' && ev.category !== ui.eventCategory) return false;
      if (ui.eventDay > 0 && ev.day !== ui.eventDay) return false;
      if (ui.eventSavedOnly && !savedSet.has(ev.id)) return false;
      if (!query) return true;
      const vName = venueMap.get(ev.venueId)?.name || '';
      const catLocalized = formatCategory(state.prefs.lang, ev.category);
      const hay = `${ev.title} ${ev.hindiName} ${ev.category} ${catLocalized} ${ev.description} ${ev.rules} ${ev.judgingCriteria} ${vName}`.toLowerCase();
      return hay.includes(query);
    });
  }

  const listHost = el('div', { className: 'editorial-list' });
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
      { className: 'events-filters stack-sm' },
      el(
        'div',
        { className: 'chip-row', role: 'group', 'aria-label': s.events_filter_categories },
        ...categories.map((cat) =>
          el(
            'button',
            {
              type: 'button',
              className: ui.eventCategory === cat ? 'chip active' : 'chip',
              'aria-pressed': ui.eventCategory === cat ? 'true' : 'false',
              dataset: cat === 'All' ? undefined : { category: categorySlug(cat) },
              onClick: () => {
                ui.eventCategory = cat;
                rerender();
              },
            },
            cat === 'All' ? s.all_categories : formatCategory(state.prefs.lang, cat),
          ),
        ),
        el(
          'button',
          {
            type: 'button',
            className: ui.eventSavedOnly ? 'chip active' : 'chip',
            'aria-pressed': ui.eventSavedOnly ? 'true' : 'false',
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
        { className: 'chip-row', role: 'group', 'aria-label': s.events_filter_days },
        el(
          'button',
          {
            type: 'button',
            className: ui.eventDay === 0 ? 'chip active' : 'chip',
            'aria-pressed': ui.eventDay === 0 ? 'true' : 'false',
            onClick: () => {
              ui.eventDay = 0;
              rerender();
            },
          },
          s.all_days,
        ),
        ...days.map((d) => {
          const dateLabel = formatEventDate(d, state.prefs.lang);
          return el(
            'button',
            {
              type: 'button',
              className: ui.eventDay === d ? 'chip active' : 'chip',
              'aria-pressed': ui.eventDay === d ? 'true' : 'false',
              onClick: () => {
                ui.eventDay = d;
                rerender();
              },
            },
            dateLabel ? `${formatDay(state.prefs.lang, d)} · ${dateLabel}` : formatDay(state.prefs.lang, d),
          );
        }),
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

  const catLabel = formatCategory(state.prefs.lang, ev.category);
  const catSlug = categorySlug(ev.category);
  const durationText = isCompetitionEvent(ev) ? formatBrochureTiming(ev, '') : '';
  const detailDateLabel = ev.day > 0 ? formatEventDate(ev.day, state.prefs.lang) : '';
  const scheduleStr =
    ev.day > 0
      ? `${formatDay(state.prefs.lang, ev.day)}${detailDateLabel ? ` (${detailDateLabel})` : ''} · ${ev.startTime || s.to_be_announced}`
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
      { className: 'editorial-section stack-sm' },
      el(
        'div',
        { className: 'meta-line' },
        catLabel
          ? el('span', {
              className: catSlug ? `cat-label cat-label-${catSlug}` : 'cat-label',
              text: catLabel,
            })
          : null,
        catLabel && durationText ? ' · ' : null,
        durationText || null,
      ),
      ev.hindiName ? el('div', { className: 'text-primary font-bold', text: ev.hindiName }) : null,
      el('div', { className: 'text-sm', text: scheduleStr }),
      venue
        ? el(
            'div',
            { className: 'text-sm' },
            `${s.venue_heading}: `,
            el('a', { href: `/venues/${encodeURIComponent(venue.id)}`, className: 'text-link font-semibold', text: venue.name }),
          )
        : el('div', { className: 'text-sm muted-text', text: `${s.venue_heading}: ${s.to_be_announced}` }),
      el(
        'div',
        { className: 'row-wrap mt-sm' },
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
          s.add_to_calendar,
        ),
      ),
      el('div', { className: 'text-xs muted-text', text: s.reminder_note }),
    ),
    ev.description
      ? el(
          'section',
          { className: 'editorial-section stack-xs' },
          sectionHeader(s.view_details),
          el('p', { className: 'm-0 leading-relaxed pre-wrap prose-measure', text: ev.description }),
        )
      : null,
    el(
      'section',
      { className: 'editorial-section stack-sm' },
      sectionHeader(s.participation_heading),
      el(
        'div',
        { className: 'grid-2' },
        infoLine(s.max_participants_label, ev.maxParticipants > 0 ? String(ev.maxParticipants) : s.to_be_announced),
        infoLine(s.max_accompanists_label, ev.maxAccompanists > 0 ? String(ev.maxAccompanists) : '0'),
        infoLine(s.max_total_label, ev.maxTotal > 0 ? String(ev.maxTotal) : s.to_be_announced),
        infoLine(s.entries_per_uni_label, ev.entriesPerUniversity > 0 ? String(ev.entriesPerUniversity) : '1'),
        durationText ? infoLine(s.time_allowed_label, durationText) : null,
        ev.setupMinutes > 0 ? infoLine(s.setup_time_label, formatDuration(state.prefs.lang, ev.setupMinutes)) : null,
      ),
    ),
    ev.rules && ev.rules.trim()
      ? el(
          'section',
          { className: 'editorial-section stack-xs' },
          sectionHeader(s.rules_heading),
          el('div', { className: 'pre-wrap leading-relaxed prose-measure', text: ev.rules }),
        )
      : null,
    ev.judgingCriteria && ev.judgingCriteria.trim()
      ? el(
          'section',
          { className: 'editorial-section stack-xs' },
          sectionHeader(s.judging_heading),
          el('div', { className: 'pre-wrap leading-relaxed prose-measure', text: ev.judgingCriteria }),
        )
      : null,
    el(
      'section',
      { className: 'editorial-section stack-xs' },
      el('div', { className: 'text-xs font-bold text-primary', text: s.coordinator_heading }),
      el('div', { className: 'font-bold', text: ev.coordinatorName || s.to_be_announced }),
      ev.coordinatorPhone
        ? el(
            'a',
            { href: safeTelHref(ev.coordinatorPhone), className: 'text-sm text-link font-semibold' },
            ev.coordinatorPhone,
          )
        : null,
    ),
    performers.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader(s.program_schedule_heading, '', String(performers.length)),
          el(
            'div',
            { className: 'editorial-list' },
            ...performers.map((p) =>
              el(
                'div',
                { className: 'editorial-row row-between-wrap' },
                el(
                  'div',
                  { className: 'row-center flex-1' },
                  el('span', {
                    className: p.status === 'live' ? 'order-num order-num-live' : 'order-num',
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
                    className: p.status === 'live' ? 'status-label status-progress' : 'text-xs muted-text font-semibold',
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
