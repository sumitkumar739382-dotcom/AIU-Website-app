// Public page renderers (zero innerHTML, zero inline styles, CSP-safe)
import {
  clear,
  DAY_DATES,
  downloadEventIcs,
  el,
  formatBrochureTiming,
  formatDisplayDate,
  getDriveThumbnailUrl,
  maskPhone,
  navigate,
  safeHttpsUrl,
  safeMailtoHref,
  safeTelHref,
} from './utils.js';
import { formatDay, formatDuration } from './i18n.js';
import { icon } from './icons.js';
import {
  BHU_EMERGENCY_GROUPS,
  FAQ_ITEMS,
  getVenuePhotoUrl,
  HOSTELS,
  OFFICIAL_MESSAGES,
  resolveGalleryImage,
} from './static-content.js';
import {
  fetchDriveImages,
  getCachedDriveImages,
  submitLostFound,
} from './api.js';
import {
  driveUrl,
  markAllNoticesRead,
  markNoticeRead,
  RoleGuard,
  setLanguage,
  setMyContingent,
  setTheme,
  showToast,
  state,
  strings,
  toggleSavedEvent,
} from './store.js';

// Persistent UI filter state across renders
const ui = {
  eventSearch: '',
  eventCategory: 'All',
  eventDay: 0,
  eventSavedOnly: false,
  noticeFilter: 'all',
  galleryDay: 0,
  galleryDriveItems: null,
  lfItems: null,
  lfLoading: false,
  lfError: '',
  lfShowForm: false,
  committeeSearch: '',
  expandedMessages: new Set(),
  expandedAiu: false,
  expandedBhu: false,
  lightbox: null,
};

function pageTopBar(title, showBack = true) {
  return el(
    'div',
    { className: 'page-top-bar' },
    showBack
      ? el(
          'button',
          {
            type: 'button',
            className: 'icon-btn',
            'aria-label': strings().back_cd,
            onClick: () => (window.history.length > 1 ? window.history.back() : navigate('/')),
          },
          icon('back', 20),
        )
      : null,
    el('h1', { className: 'page-top-title', text: title }),
  );
}

function sectionHeader(title, iconName = '', trailing = '') {
  return el(
    'div',
    { className: 'section-header' },
    el(
      'h2',
      { className: 'section-title' },
      iconName ? icon(iconName, 18) : null,
      title,
    ),
    trailing ? el('span', { className: 'muted-text text-sm font-semibold', text: trailing }) : null,
  );
}

function liveStatusBadge(status) {
  const s = String(status || '').trim();
  if (!s) return null;
  const low = s.toLowerCase();
  let cls = 'pill pill-status-open';
  if (low.includes('progress') || low.includes('busy')) cls = 'pill pill-status-progress';
  else if (low.includes('crowd') || low.includes('full')) cls = 'pill pill-status-crowded';
  else if (low.includes('clos')) cls = 'pill pill-status-closed';
  return el('span', { className: cls, text: s });
}

function infoLine(label, value) {
  if (!value) return null;
  return el(
    'div',
    {},
    el('div', { className: 'text-xs font-bold text-primary', text: label }),
    el('div', { className: 'leading-relaxed', text: value }),
  );
}

function openModal(contentEl, wide = false) {
  closeModal();
  const backdrop = el(
    'div',
    {
      id: 'active-modal',
      className: 'modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      onClick: (e) => {
        if (e.target === backdrop) closeModal();
      },
    },
    el('div', { className: wide ? 'modal-panel modal-panel-wide' : 'modal-panel' }, contentEl),
  );
  document.body.appendChild(backdrop);
  const firstBtn = backdrop.querySelector('button, a, input, select, textarea');
  if (firstBtn) firstBtn.focus();
}

export function closeModal() {
  const existing = document.getElementById('active-modal');
  if (existing) existing.remove();
}

function openLightbox({ badge, imgSrc, title, caption, extraNodes = [] }) {
  openModal(
    el(
      'div',
      { className: 'stack-sm' },
      el(
        'div',
        { className: 'row-between' },
        badge ? el('span', { className: 'pill pill-saffron-solid', text: badge }) : el('span'),
        el(
          'button',
          {
            type: 'button',
            className: 'icon-btn',
            'aria-label': strings().close_button,
            onClick: closeModal,
          },
          icon('close', 20),
        ),
      ),
      el('img', {
        src: imgSrc,
        alt: title || 'Festival image',
        className: 'lightbox-img',
      }),
      el(
        'div',
        { className: 'stack-xs' },
        title ? el('h3', { className: 'm-0', text: title }) : null,
        caption ? el('p', { className: 'muted-text text-sm m-0', text: caption }) : null,
        ...extraNodes,
      ),
    ),
    true,
  );
}

function venueMapById() {
  return new Map(state.venues.map((v) => [v.id, v]));
}

function triggerInstallPrompt(rerender) {
  if (!state.deferredInstallPrompt) return;
  const prompt = state.deferredInstallPrompt;
  prompt.prompt();
  prompt.userChoice
    .catch(() => {})
    .finally(() => {
      state.deferredInstallPrompt = null;
      rerender();
    });
}

// ---------------------------------------------------------------------------
// 1. HOME
// ---------------------------------------------------------------------------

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

  // Install prompt card (when installable and not already standalone)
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

  // Brochure card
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
          el('h2', { className: 'm-0 font-bold', text: s.official_brochure_title }),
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

  // Quick Access Grid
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

  // Official messages preview (first 3 dignitaries)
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
              onClick: () => navigate('/messages'),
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
              el('h3', { className: 'm-0 font-bold', text: msg.name }),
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

  // Official Festival Contacts preview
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
            el('h2', { className: 'm-0 font-bold', text: s.emergency_banner_title }),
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

// ---------------------------------------------------------------------------
// 2. EVENTS LIST
// ---------------------------------------------------------------------------

export function renderEvents(container, rerender) {
  const s = strings();
  const venueMap = venueMapById();
  const savedSet = new Set(state.prefs.savedEventIds);

  const categories = ['All', ...Array.from(new Set(state.events.map((e) => e.category).filter(Boolean)))];
  const days = [1, 2, 3, 4, 5];

  const q = ui.eventSearch.trim().toLowerCase();
  const filtered = state.events.filter((ev) => {
    if (ui.eventCategory !== 'All' && ev.category !== ui.eventCategory) return false;
    if (ui.eventDay > 0 && ev.day !== ui.eventDay) return false;
    if (ui.eventSavedOnly && !savedSet.has(ev.id)) return false;
    if (!q) return true;
    const vName = venueMap.get(ev.venueId)?.name || '';
    const hay = `${ev.title} ${ev.hindiName} ${ev.category} ${ev.description} ${ev.rules} ${ev.judgingCriteria} ${vName}`.toLowerCase();
    return hay.includes(q);
  });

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
  renderEventListCards(listHost, filtered, venueMap, savedSet, s, rerender);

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
          onClick: () => navigate(`/events/${encodeURIComponent(ev.id)}`),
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
          el('h2', { className: 'm-0 font-bold', text: state.prefs.lang === 'hi' && ev.hindiName ? ev.hindiName : ev.title }),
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

// ---------------------------------------------------------------------------
// 3. EVENT DETAIL
// ---------------------------------------------------------------------------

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
      el('h2', { className: 'font-display m-0', text: ev.title }),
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
              showToast(s.add_to_calendar);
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

// ---------------------------------------------------------------------------
// 4. VENUES & VENUE DETAIL
// ---------------------------------------------------------------------------

export function renderVenues(container) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.nav_venues, false),
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader(s.campus_map_title, 'compass'),
      el(
        'div',
        { className: 'map-embed-wrap' },
        el('iframe', {
          className: 'map-embed-frame map-embed-frame-lg',
          title: s.campus_map_title,
          src: 'https://maps.google.com/maps?q=Banaras%20Hindu%20University%2C%20Varanasi&z=15&output=embed',
          loading: 'lazy',
          referrerpolicy: 'no-referrer-when-downgrade',
        }),
      ),
      el(
        'a',
        {
          href: 'https://www.google.com/maps/search/?api=1&query=Banaras+Hindu+University+Varanasi',
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-primary btn-full',
        },
        icon('nav', 16),
        s.get_directions_google_maps,
      ),
    ),
    sectionHeader(s.all_venues_heading, 'pin', String(state.venues.length)),
    el(
      'div',
      { className: 'grid-2' },
      ...state.venues.map((v) => {
        const photo = getVenuePhotoUrl(v.id);
        return el(
          'article',
          {
            className: 'fest-card fest-card-clickable fest-card-pad stack-sm',
            onClick: () => navigate(`/venues/${encodeURIComponent(v.id)}`),
          },
          photo
            ? el(
                'div',
                { className: 'venue-photo-box' },
                el('img', {
                  src: photo,
                  alt: v.name,
                  width: '800',
                  height: '440',
                  loading: 'lazy',
                }),
              )
            : null,
          el(
            'div',
            { className: 'row-between' },
            liveStatusBadge(v.liveStatus) || el('span'),
            el('span', {
              className: 'pill pill-primary',
              text: v.capacity > 0 ? `${v.capacity} seats` : s.to_be_announced,
            }),
          ),
          el('h2', { className: 'm-0 font-bold', text: v.name }),
          el('p', { className: 'm-0 text-sm muted-text', text: v.description || s.to_be_announced }),
          el(
            'div',
            { className: 'text-sm font-bold text-primary' },
            s.view_details,
          ),
        );
      }),
    ),
  );
  clear(container);
  container.appendChild(root);
}

export function renderVenueDetail(container, venueId) {
  const s = strings();
  const venue = state.venues.find((v) => v.id === venueId);
  if (!venue) {
    clear(container);
    container.appendChild(
      el(
        'div',
        { className: 'stack-md' },
        pageTopBar(s.nav_venues),
        el('div', { className: 'fest-card fest-card-pad empty-state', text: s.empty_results }),
      ),
    );
    return;
  }
  const photo = getVenuePhotoUrl(venue.id);
  const howToReach = venue.howToReach || venue.directions?.[0]?.steps?.join(' • ') || '';
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${venue.name}, Banaras Hindu University, Varanasi`)}&z=16&output=embed`;
  const travel = state.officialContent?.howToReach;

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(venue.name),
    el(
      'div',
      { className: 'row-between' },
      liveStatusBadge(venue.liveStatus) || (venue.qrOnBrochure ? el('span', { className: 'pill pill-secondary', text: s.brochure_qr_badge }) : el('span')),
      el('span', {
        className: 'pill pill-primary',
        text: venue.capacity > 0 ? `Capacity: ${venue.capacity}` : s.to_be_announced,
      }),
    ),
    photo
      ? el(
          'div',
          { className: 'venue-photo-box' },
          el('img', { src: photo, alt: venue.name, width: '900', height: '480', loading: 'lazy' }),
        )
      : el('div', { className: 'fest-media-placeholder' }, icon('image', 24), el('span', { text: s.to_be_announced })),
    el('p', { className: 'm-0 leading-relaxed', text: venue.description || s.to_be_announced }),
    el(
      'div',
      { className: 'fest-card fest-card-pad row-center' },
      icon('user', 18, 'text-primary'),
      el(
        'div',
        {},
        el('div', { className: 'text-xs font-bold text-primary', text: s.coordinator_heading }),
        el('div', { className: 'font-bold', text: venue.coordinatorName || s.to_be_announced }),
      ),
    ),
    venue.facilities?.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader(s.facilities_heading),
          el('div', { className: 'chip-row' }, ...venue.facilities.map((f) => el('span', { className: 'pill pill-neutral', text: f }))),
        )
      : null,
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader(s.campus_map_title, 'compass'),
      el(
        'div',
        { className: 'map-embed-wrap' },
        el('iframe', {
          className: 'map-embed-frame',
          title: venue.name,
          src: mapUrl,
          loading: 'lazy',
          referrerpolicy: 'no-referrer-when-downgrade',
        }),
      ),
      howToReach ? el('p', { className: 'muted-text text-sm m-0', text: `${s.how_to_reach_heading}: ${howToReach}` }) : null,
      safeHttpsUrl(venue.mapsUrl)
        ? el(
            'a',
            {
              href: safeHttpsUrl(venue.mapsUrl),
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'btn btn-primary btn-full',
            },
            icon('nav', 16),
            s.get_directions_google_maps,
          )
        : null,
    ),
    venue.directions?.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader(s.directions_heading, 'nav'),
          ...venue.directions.map((dir) =>
            el(
              'div',
              { className: 'fest-card fest-card-pad stack-xs' },
              el('div', { className: 'font-bold', text: state.prefs.lang === 'hi' ? `${dir.from} से` : `From ${dir.from}` }),
              el('ol', { className: 'list-styled' }, ...(dir.steps || []).map((step) => el('li', { text: step }))),
            ),
          ),
        )
      : travel?.options?.length > 0
        ? el(
            'section',
            { className: 'fest-card fest-card-pad stack-xs' },
            sectionHeader(s.travel_routes_heading, 'nav'),
            travel.mainEntry ? el('div', { className: 'text-sm font-bold text-primary', text: `Main Entry: ${travel.mainEntry}` }) : null,
            ...travel.options.map((opt) =>
              el('div', { className: 'text-sm muted-text', text: `${opt.from} (${opt.distanceKm} km): ${(opt.via || []).join(' → ')}` }),
            ),
          )
        : null,
  );
  clear(container);
  container.appendChild(root);
}

// ---------------------------------------------------------------------------
// 5. NOTICES & NOTICE DETAIL
// ---------------------------------------------------------------------------

export function renderNotices(container, rerender) {
  const s = strings();
  const readSet = new Set(state.prefs.readNoticeIds);
  const sorted = [...state.notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const tA = a.createdAt ? a.createdAt.getTime() : 0;
    const tB = b.createdAt ? b.createdAt.getTime() : 0;
    return tB - tA;
  });
  const filtered = ui.noticeFilter === 'all' ? sorted : sorted.filter((n) => n.type === ui.noticeFilter);

  const root = el(
    'div',
    { className: 'stack-md' },
    el(
      'div',
      { className: 'row-between-wrap' },
      pageTopBar(s.nav_notices, false),
      state.notices.length > 0
        ? el(
            'button',
            {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              onClick: () => {
                markAllNoticesRead();
                rerender();
              },
            },
            icon('check', 15),
            s.mark_all_read,
          )
        : null,
    ),
    el(
      'div',
      { className: 'chip-row' },
      ...['all', 'general', 'event', 'alert'].map((f) =>
        el(
          'button',
          {
            type: 'button',
            className: ui.noticeFilter === f ? 'chip active' : 'chip',
            onClick: () => {
              ui.noticeFilter = f;
              rerender();
            },
          },
          s[`filter_${f}`] || f,
        ),
      ),
    ),
    filtered.length === 0
      ? el(
          'div',
          { className: 'fest-card fest-card-muted fest-card-pad empty-state' },
          el('p', { className: 'muted-text m-0', text: s.notices_publish_soon }),
        )
      : el(
          'div',
          { className: 'stack-sm' },
          ...filtered.map((n) => {
            const unread = !readSet.has(n.id);
            const cls = [
              'fest-card',
              'fest-card-clickable',
              'fest-card-pad',
              'stack-xs',
              n.type === 'alert' ? 'fest-card-alert' : '',
              unread ? 'notice-unread' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return el(
              'article',
              {
                className: cls,
                onClick: () => {
                  markNoticeRead(n.id);
                  navigate(`/notices/${encodeURIComponent(n.id)}`);
                },
              },
              el(
                'div',
                { className: 'row-between-wrap' },
                el(
                  'div',
                  { className: 'row-wrap' },
                  n.pinned ? el('span', { className: 'pill pill-saffron-solid', text: s.pinned_badge }) : null,
                  n.type === 'alert' ? el('span', { className: 'pill pill-alert', text: s.alert_badge }) : null,
                  unread ? el('span', { className: 'unread-dot', 'aria-label': 'Unread' }) : null,
                ),
                el('span', { className: 'text-xs muted-text', text: formatDisplayDate(n.createdAt, s.just_now) }),
              ),
              el('h2', { className: 'm-0 font-bold', text: n.title }),
              el('p', { className: 'm-0 text-sm muted-text', text: n.body.length > 180 ? `${n.body.slice(0, 180)}…` : n.body }),
            );
          }),
        ),
  );
  clear(container);
  container.appendChild(root);
}

export function renderNoticeDetail(container, noticeId) {
  const s = strings();
  const notice = state.notices.find((n) => n.id === noticeId);
  if (!notice) {
    clear(container);
    container.appendChild(
      el(
        'div',
        { className: 'stack-md' },
        pageTopBar(s.nav_notices),
        el('div', { className: 'fest-card fest-card-pad empty-state', text: s.empty_results }),
      ),
    );
    return;
  }
  markNoticeRead(notice.id);
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.nav_notices),
    el(
      'article',
      { className: notice.type === 'alert' ? 'fest-card fest-card-alert fest-card-pad stack-sm' : 'fest-card fest-card-pad stack-sm' },
      el(
        'div',
        { className: 'row-wrap' },
        notice.pinned ? el('span', { className: 'pill pill-saffron-solid', text: s.pinned_badge }) : null,
        notice.type === 'alert' ? el('span', { className: 'pill pill-alert', text: s.alert_badge }) : null,
        el('span', { className: 'text-xs muted-text', text: formatDisplayDate(notice.createdAt, s.just_now) }),
      ),
      el('h2', { className: 'font-display m-0', text: notice.title }),
      el('p', { className: 'm-0 pre-wrap leading-relaxed', text: notice.body }),
      notice.eventId
        ? el(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary',
              onClick: () => navigate(`/events/${encodeURIComponent(notice.eventId)}`),
            },
            s.view_linked_event,
          )
        : null,
    ),
  );
  clear(container);
  container.appendChild(root);
}

// ---------------------------------------------------------------------------
// 6. GALLERY
// ---------------------------------------------------------------------------

export function renderGallery(container, rerender) {
  const s = strings();
  const dUrl = driveUrl();

  if (ui.galleryDriveItems === null) {
    ui.galleryDriveItems = getCachedDriveImages('gallery').map((im, idx) => ({
      id: `gdrive_${im.fileId}`,
      title: im.caption || im.name || 'Festival Photo',
      caption: im.caption || im.name || '',
      day: Number(im.day || 1),
      imageKey: im.imageUrl,
      order: 1000 + idx,
    }));
    if (dUrl) {
      fetchDriveImages(dUrl, 'gallery')
        .then((imgs) => {
          ui.galleryDriveItems = imgs.map((im, idx) => ({
            id: `gdrive_${im.fileId}`,
            title: im.caption || im.name || 'Festival Photo',
            caption: im.caption || im.name || '',
            day: Number(im.day || 1),
            imageKey: im.imageUrl,
            order: 1000 + idx,
          }));
          if (window.location.hash.startsWith('#/gallery')) rerender();
        })
        .catch(() => {});
    }
  }

  const seen = new Set(state.gallery.map((g) => g.imageKey));
  const combined = [
    ...state.gallery,
    ...(ui.galleryDriveItems || []).filter((d) => !seen.has(d.imageKey)),
  ];
  const filtered = (ui.galleryDay === 0 ? combined : combined.filter((g) => g.day === ui.galleryDay)).sort(
    (a, b) => a.day - b.day || a.order - b.order,
  );

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.gallery_title, false),
    !dUrl
      ? el('div', { className: 'fest-card fest-card-secondary fest-card-pad text-sm', text: s.gallery_unconfigured })
      : null,
    el(
      'div',
      { className: 'chip-row' },
      el(
        'button',
        {
          type: 'button',
          className: ui.galleryDay === 0 ? 'chip active' : 'chip',
          onClick: () => {
            ui.galleryDay = 0;
            rerender();
          },
        },
        s.all_days,
      ),
      ...[1, 2, 3, 4, 5].map((day) =>
        el(
          'button',
          {
            type: 'button',
            className: ui.galleryDay === day ? 'chip active' : 'chip',
            onClick: () => {
              ui.galleryDay = day;
              rerender();
            },
          },
          formatDay(state.prefs.lang, day),
        ),
      ),
    ),
    filtered.length === 0
      ? el(
          'div',
          { className: 'fest-card fest-card-pad empty-state stack-xs' },
          icon('image', 28, 'text-primary'),
          el('p', { className: 'm-0 muted-text', text: s.gallery_empty }),
        )
      : el(
          'div',
          { className: 'gallery-grid' },
          ...filtered.map((item) => {
            const fullSrc = resolveGalleryImage(item.imageKey);
            const thumbSrc = getDriveThumbnailUrl(fullSrc, 800);
            const dayLabel = formatDay(state.prefs.lang, item.day);
            return el(
              'article',
              {
                className: 'fest-card fest-card-clickable gallery-card',
                tabIndex: 0,
                onClick: () => openLightbox({ badge: dayLabel, imgSrc: fullSrc, title: item.title, caption: item.caption }),
                onKeydown: (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openLightbox({ badge: dayLabel, imgSrc: fullSrc, title: item.title, caption: item.caption });
                  }
                },
              },
              el(
                'div',
                { className: 'gallery-card-media' },
                el('img', {
                  src: thumbSrc,
                  alt: item.title,
                  width: '800',
                  height: '600',
                  loading: 'lazy',
                }),
                el('span', { className: 'pill pill-saffron-solid gallery-day-badge', text: dayLabel }),
              ),
              el(
                'div',
                { className: 'fest-card-pad stack-xs' },
                el('div', { className: 'font-bold', text: item.title }),
                item.caption ? el('div', { className: 'text-sm muted-text', text: item.caption }) : null,
              ),
            );
          }),
        ),
  );
  clear(container);
  container.appendChild(root);
}

// ---------------------------------------------------------------------------
// 7. LOST & FOUND (public sees Lost only, masked phones, no names)
// ---------------------------------------------------------------------------

export function renderLostFound(container, rerender) {
  const s = strings();
  const dUrl = driveUrl();
  const isStaff = state.staff && RoleGuard.canAccessAdmin(state.staff.role, state.staff.disabled);

  const loadLf = () => {
    if (!dUrl) {
      ui.lfItems = [];
      ui.lfLoading = false;
      return;
    }
    ui.lfLoading = true;
    ui.lfError = '';
    fetchDriveImages(dUrl, 'lost_and_found')
      .then((list) => {
        ui.lfItems = list;
        ui.lfLoading = false;
        if (window.location.hash.startsWith('#/lost-found')) rerender();
      })
      .catch(() => {
        ui.lfError = s.empty_results;
        ui.lfLoading = false;
        if (window.location.hash.startsWith('#/lost-found')) rerender();
      });
  };

  if (ui.lfItems === null) {
    ui.lfItems = getCachedDriveImages('lost_and_found');
    if (dUrl) loadLf();
  }

  const publicItems = (ui.lfItems || []).filter((it) => (it.status || 'Lost').toLowerCase() !== 'found');

  const openReportForm = () => {
    let selectedFile = null;
    const statusSel = el(
      'select',
      { id: 'lf-status', className: 'input-field', required: true },
      el('option', { value: 'Lost', text: 'Lost' }),
      el('option', { value: 'Found', text: 'Found' }),
    );
    const fileInput = el('input', {
      id: 'lf-file',
      type: 'file',
      accept: 'image/*',
      className: 'input-field',
      required: true,
      onChange: (e) => {
        selectedFile = e.target.files?.[0] || null;
      },
    });
    const descInput = el('textarea', {
      id: 'lf-desc',
      className: 'input-field',
      rows: '3',
      maxLength: '300',
      placeholder: 'Describe the item, colour, and where it was lost or found.',
      required: true,
    });
    const nameInput = el('input', {
      id: 'lf-name',
      type: 'text',
      className: 'input-field',
      maxLength: '60',
      placeholder: 'Your full name',
      required: true,
    });
    const phoneInput = el('input', {
      id: 'lf-phone',
      type: 'tel',
      className: 'input-field',
      maxLength: '20',
      placeholder: '+91 98765 43210',
      required: true,
    });
    const errEl = el('div', { className: 'text-sm text-danger hidden' });
    const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary', text: 'Submit Report' });

    const form = el(
      'form',
      {
        className: 'stack-sm',
        onSubmit: async (e) => {
          e.preventDefault();
          errEl.classList.add('hidden');
          if (!selectedFile) {
            errEl.textContent = 'Please select an image.';
            errEl.classList.remove('hidden');
            return;
          }
          submitBtn.disabled = true;
          submitBtn.textContent = 'Uploading…';
          try {
            await submitLostFound(dUrl, selectedFile, {
              status: statusSel.value,
              description: descInput.value,
              contactName: nameInput.value,
              contactPhone: phoneInput.value,
            });
            closeModal();
            showToast(s.lost_found_submitted);
          } catch (err) {
            errEl.textContent = err?.message || 'Upload failed.';
            errEl.classList.remove('hidden');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Report';
          }
        },
      },
      el('h3', { className: 'm-0', text: 'Report Lost & Found Item' }),
      el('p', { className: 'text-sm muted-text m-0', text: s.lost_found_submitted }),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-status', className: 'field-label', text: 'Status *' }), statusSel),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-file', className: 'field-label', text: 'Photo (JPEG, PNG, or WebP) *' }), fileInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-desc', className: 'field-label', text: 'Description (max 300 chars) *' }), descInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-name', className: 'field-label', text: 'Contact Name (private to organisers, max 60) *' }), nameInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-phone', className: 'field-label', text: 'Contact Phone (masked publicly, max 20) *' }), phoneInput),
      errEl,
      el(
        'div',
        { className: 'row-between' },
        el('button', { type: 'button', className: 'btn btn-outline', onClick: closeModal }, s.cancel_button),
        submitBtn,
      ),
    );
    openModal(form);
  };

  const root = el(
    'div',
    { className: 'stack-md' },
    el(
      'div',
      { className: 'row-between-wrap' },
      pageTopBar(s.lost_found_title, false),
      el(
        'div',
        { className: 'row-wrap' },
        dUrl
          ? el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: loadLf }, icon('refresh', 15), s.refresh_button)
          : null,
        dUrl
          ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: openReportForm }, icon('upload', 15), 'Report Item')
          : null,
        isStaff
          ? el('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => navigate('/admin') }, icon('shield', 15), 'Moderate')
          : null,
      ),
    ),
    !dUrl
      ? el('div', { className: 'fest-card fest-card-pad empty-state', text: s.lost_found_unconfigured })
      : ui.lfLoading && publicItems.length === 0
        ? el('div', { className: 'fest-card fest-card-pad empty-state', text: s.loading_data })
        : publicItems.length === 0
          ? el(
              'div',
              { className: 'fest-card fest-card-pad empty-state stack-xs' },
              icon('package', 28, 'text-primary'),
              el('p', { className: 'm-0 muted-text', text: s.lost_found_empty }),
            )
          : el(
              'div',
              { className: 'gallery-grid' },
              ...publicItems.map((it) => {
                const phoneDisplay = it.contactPhone
                  ? (it.contactPhone.includes('*') ? it.contactPhone : maskPhone(it.contactPhone))
                  : '';
                return el(
                  'article',
                  {
                    className: 'fest-card fest-card-clickable gallery-card',
                    onClick: () =>
                      openLightbox({
                        badge: 'Lost',
                        imgSrc: it.imageUrl,
                        title: it.description || it.caption || 'Lost item',
                        caption: phoneDisplay ? `Contact: ${phoneDisplay}` : '',
                      }),
                  },
                  el(
                    'div',
                    { className: 'gallery-card-media' },
                    el('img', {
                      src: getDriveThumbnailUrl(it.imageUrl, 800),
                      alt: it.description || it.name || 'Lost item',
                      width: '800',
                      height: '600',
                      loading: 'lazy',
                    }),
                    el('span', { className: 'pill pill-alert gallery-day-badge', text: 'Lost' }),
                  ),
                  el(
                    'div',
                    { className: 'fest-card-pad stack-xs' },
                    el('div', { className: 'font-bold', text: it.description || it.caption || it.name || 'Lost item' }),
                    it.contactPhone
                      ? el('div', { className: 'row-center text-sm muted-text' }, icon('phone', 14), it.contactPhone.includes('*') ? it.contactPhone : maskPhone(it.contactPhone))
                      : null,
                  ),
                );
              }),
            ),
  );
  clear(container);
  container.appendChild(root);
}

// ---------------------------------------------------------------------------
// 8. ACCOMMODATION
// ---------------------------------------------------------------------------

export function renderAccommodation(container) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.accommodation_title, false),
    sectionHeader(s.accommodation_subtitle, 'building', String(HOSTELS.length)),
    el(
      'div',
      { className: 'fest-card fest-card-secondary fest-card-pad text-sm stack-xs' },
      el('div', {
        text: 'The following list compiles the 11 BHU hostels identified for the festival. Select Open Google Maps to view each location.',
      }),
      el('div', {
        className: 'muted-text',
        text: 'Note: Map links open Google Maps search results for each hostel name.',
      }),
    ),
    el(
      'div',
      { className: 'grid-2' },
      ...HOSTELS.map((h, idx) =>
        el(
          'article',
          { className: 'fest-card fest-card-pad stack-sm' },
          h.imageUrl
            ? el(
                'div',
                { className: 'hostel-photo-box' },
                el('img', { src: h.imageUrl, alt: h.name, width: '800', height: '400', loading: 'lazy' }),
              )
            : el(
                'div',
                { className: 'fest-media-placeholder' },
                icon('image', 22),
                el('span', { text: 'Hostel photo' }),
              ),
          el('h2', { className: 'm-0 font-bold', text: `${idx + 1}. ${h.name}` }),
          el('div', { className: 'text-sm muted-text', text: 'Banaras Hindu University, Varanasi' }),
          safeHttpsUrl(h.mapsUrl)
            ? el(
                'a',
                {
                  href: safeHttpsUrl(h.mapsUrl),
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: 'btn btn-primary btn-full',
                },
                icon('nav', 16),
                'Open Google Maps',
              )
            : null,
        ),
      ),
    ),
  );
  clear(container);
  container.appendChild(root);
}

// ---------------------------------------------------------------------------
// 9. HELP (Official Contacts + BHU Emergency + FAQ + Discreet Staff Link)
// ---------------------------------------------------------------------------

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
        onClick: () => navigate('/settings'),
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

// ---------------------------------------------------------------------------
// 10. MESSAGES, COMMITTEE, RULES & INFO, ABOUT
// ---------------------------------------------------------------------------

export function renderMessages(container, rerender) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.messages_title),
    sectionHeader('Messages from Dignitaries', 'message', `${OFFICIAL_MESSAGES.length}`),
    ...OFFICIAL_MESSAGES.map((msg) => {
      const expanded = ui.expandedMessages.has(msg.id);
      const shown = expanded ? msg.paragraphs : msg.paragraphs.slice(0, 1);
      return el(
        'article',
        { className: 'fest-card fest-card-pad stack-sm' },
        el(
          'div',
          { className: 'row-start' },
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
            { className: 'flex-1' },
            el('h2', { className: 'm-0 font-bold', text: msg.name }),
            el('p', { className: 'muted-text text-sm font-semibold m-0', text: msg.designation }),
            el('p', { className: 'muted-text text-xs m-0', text: msg.organization }),
            msg.contactLines.length > 0
              ? el('p', { className: 'muted-text text-xs m-0', text: msg.contactLines.join(' • ') })
              : null,
          ),
        ),
        el(
          'div',
          { className: 'stack-sm' },
          ...shown.map((p) => el('p', { className: 'm-0 leading-relaxed', text: p })),
        ),
        msg.paragraphs.length > 1
          ? el(
              'div',
              {},
              el(
                'button',
                {
                  type: 'button',
                  className: 'btn btn-outline btn-sm',
                  onClick: () => {
                    if (expanded) ui.expandedMessages.delete(msg.id);
                    else ui.expandedMessages.add(msg.id);
                    rerender();
                  },
                },
                expanded ? s.show_less : s.read_more,
              ),
            )
          : null,
      );
    }),
  );
  clear(container);
  container.appendChild(root);
}

export function renderCommittee(container, rerender) {
  const s = strings();
  const comm = state.officialContent?.organisingCommittee || {};
  const devTeam = state.officialContent?.developerTeam || [];
  const q = ui.committeeSearch.trim().toLowerCase();

  const leadership = [
    { roleTitle: 'Patron', member: comm.patron },
    { roleTitle: 'Organising Secretary', member: comm.organisingSecretary },
    { roleTitle: 'Cultural Co-ordinator', member: comm.culturalCoordinator },
    { roleTitle: 'Joint Secretary', member: comm.jointSecretary },
  ].filter((x) => x.member?.name);

  const members = (comm.members || []).filter((m) => !q || `${m.name} ${m.role}`.toLowerCase().includes(q));
  const core = (comm.coreCommittee || []).filter((m) => !q || `${m.name} ${m.department} ${m.responsibility}`.toLowerCase().includes(q));
  const devs = devTeam.filter((d) => !q || `${d.name} ${d.details || ''}`.toLowerCase().includes(q));

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.committee_title),
    el(
      'div',
      { className: 'search-box' },
      el('label', { htmlFor: 'committee-search', className: 'sr-only', text: 'Search committee' }),
      el('span', { className: 'search-box-icon' }, icon('search', 18)),
      el('input', {
        id: 'committee-search',
        type: 'search',
        className: 'input-field',
        placeholder: 'Search committee member, role, or department',
        value: ui.committeeSearch,
        onInput: (e) => {
          ui.committeeSearch = e.target.value;
          rerender();
        },
      }),
    ),
    !q && leadership.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Key Office Bearers', 'users'),
          el(
            'div',
            { className: 'grid-2' },
            ...leadership.map((l) =>
              el(
                'div',
                { className: 'fest-card fest-card-primary fest-card-pad' },
                el('div', { className: 'text-xs font-bold text-primary', text: l.roleTitle }),
                el('div', { className: 'font-bold', text: l.member.name }),
                el('div', { className: 'text-sm muted-text', text: l.member.role }),
              ),
            ),
          ),
        )
      : null,
    members.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Organising Committee Members', 'users', String(members.length)),
          el(
            'div',
            { className: 'grid-2' },
            ...members.map((m) =>
              el('div', { className: 'fest-card fest-card-pad' }, el('div', { className: 'font-bold', text: m.name }), el('div', { className: 'text-sm muted-text', text: m.role })),
            ),
          ),
        )
      : null,
    core.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Core Committee', 'users', String(core.length)),
          el(
            'div',
            { className: 'grid-2' },
            ...core.map((m) =>
              el(
                'div',
                { className: 'fest-card fest-card-pad' },
                el('div', { className: 'font-bold', text: m.name }),
                el('div', { className: 'text-sm font-semibold text-primary', text: m.responsibility }),
                el('div', { className: 'text-xs muted-text', text: m.department }),
              ),
            ),
          ),
        )
      : null,
    devs.length > 0
      ? el(
          'section',
          { className: 'stack-sm' },
          sectionHeader('Developer Team', 'users', String(devs.length)),
          el(
            'div',
            { className: 'grid-2' },
            ...devs.map((d) =>
              el(
                'div',
                { className: 'fest-card fest-card-secondary fest-card-pad' },
                el('div', { className: 'font-bold', text: d.name }),
                d.details ? el('div', { className: 'text-sm muted-text', text: d.details }) : null,
              ),
            ),
          ),
        )
      : null,
  );
  clear(container);
  container.appendChild(root);
}

export function renderRulesInfo(container) {
  const s = strings();
  const oc = state.officialContent || {};
  const cp = oc.culturalProcession || {};
  const cont = oc.contingent || {};
  const log = oc.logistics || {};
  const safety = oc.safetyAndRules || {};

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.rules_info_title),
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Cultural Procession', 'users'),
      cp.note ? el('p', { className: 'm-0 font-semibold', text: cp.note }) : null,
      cp.types?.length ? el('ul', { className: 'list-styled' }, ...cp.types.map((t) => el('li', { text: t }))) : null,
      cp.rules?.length ? el('ul', { className: 'list-styled' }, ...cp.rules.map((r) => el('li', { text: r }))) : null,
    ),
    oc.eligibility?.length
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Eligibility Criteria', 'shield', String(oc.eligibility.length)),
          el('ul', { className: 'list-styled' }, ...oc.eligibility.map((e) => el('li', { text: e }))),
        )
      : null,
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Contingent Rules', 'users'),
      cont.maxStrength > 0 ? infoLine('Maximum Contingent Strength', String(cont.maxStrength)) : null,
      infoLine('Composition', cont.composition),
      cont.notes?.length ? el('ul', { className: 'list-styled' }, ...cont.notes.map((n) => el('li', { text: n }))) : null,
    ),
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Travel, Food & Accommodation', 'building'),
      infoLine('Identity Card', log.idCard),
      infoLine('Travel', log.travel),
      infoLine('Food', log.food),
      infoLine('Accommodation', log.accommodation),
      infoLine('Clothing & Essentials', log.clothing),
      infoLine('Photographs', log.photos),
    ),
    el(
      'section',
      { className: 'fest-card fest-card-pad stack-sm' },
      sectionHeader('Safety, Medical & Discipline', 'alert'),
      safety.medical?.length ? el('ul', { className: 'list-styled' }, ...safety.medical.map((m) => el('li', { text: m }))) : null,
      safety.discipline?.length ? el('ul', { className: 'list-styled' }, ...safety.discipline.map((d) => el('li', { text: d }))) : null,
      infoLine('Props & Stage Safety', safety.props),
      infoLine('Disqualification', safety.disqualification),
    ),
    oc.judgmentAndAppeals?.length
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Judgment & Appeals', 'gavel'),
          el('ul', { className: 'list-styled' }, ...oc.judgmentAndAppeals.map((j) => el('li', { text: j }))),
        )
      : null,
  );
  clear(container);
  container.appendChild(root);
}

export function renderAbout(container, rerender) {
  const s = strings();
  const oc = state.officialContent || {};
  const fest = oc.festival || {};
  const committees = oc.festCommittees || [];

  const renderExpandable = (text, expanded, toggle) => {
    const blocks = String(text || '').split('\n\n').filter(Boolean);
    const shown = expanded ? blocks : blocks.slice(0, 1);
    return el(
      'div',
      { className: 'stack-sm' },
      ...shown.map((b) => el('p', { className: 'm-0 leading-relaxed pre-wrap', text: b })),
      blocks.length > 1
        ? el(
            'div',
            {},
            el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: toggle }, expanded ? s.show_less : s.read_more),
          )
        : null,
    );
  };

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.about_festival_title),
    el(
      'section',
      { className: 'fest-card fest-card-primary fest-card-pad stack-sm' },
      sectionHeader(fest.brandName || s.welcome_title, 'info'),
      fest.brandNameHindi ? el('div', { className: 'font-bold text-primary', text: fest.brandNameHindi }) : null,
      infoLine('Official Title', fest.fullName),
      infoLine('Dates', fest.dates?.display),
      infoLine('Host University', fest.host),
      infoLine('Organiser', fest.organiser),
      infoLine('Contact Email', fest.contactEmail),
      fest.contactEmail
        ? el(
            'a',
            { href: safeMailtoHref(fest.contactEmail, fest.brandName || s.welcome_title), className: 'btn btn-primary btn-full' },
            icon('mail', 16),
            `Email ${fest.contactEmail}`,
          )
        : null,
    ),
    oc.about?.aiu
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Association of Indian Universities (AIU)', 'building'),
          renderExpandable(oc.about.aiu, ui.expandedAiu, () => {
            ui.expandedAiu = !ui.expandedAiu;
            rerender();
          }),
        )
      : null,
    oc.about?.bhu
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Banaras Hindu University (BHU)', 'building'),
          renderExpandable(oc.about.bhu, ui.expandedBhu, () => {
            ui.expandedBhu = !ui.expandedBhu;
            rerender();
          }),
        )
      : null,
    committees.length > 0
      ? el(
          'section',
          { className: 'fest-card fest-card-pad stack-sm' },
          sectionHeader('Festival Committees', 'users', String(committees.length)),
          ...committees.map((c) =>
            el(
              'details',
              { className: 'accordion-item' },
              el('summary', { className: 'accordion-summary' }, el('span', { text: c.name }), icon('chevronRight', 16)),
              el(
                'div',
                { className: 'accordion-body stack-xs' },
                infoLine('Chairperson', c.chairperson),
                infoLine('Co-chairperson', c.coChairperson),
                c.members?.length
                  ? el('ul', { className: 'list-styled' }, ...c.members.map((m) => el('li', { text: m })))
                  : null,
              ),
            ),
          ),
        )
      : null,
  );
  clear(container);
  container.appendChild(root);
}

// ---------------------------------------------------------------------------
// 11. SETTINGS (Language, Theme, My Schedule, My Contingent, PWA Install, Privacy)
// ---------------------------------------------------------------------------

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
        el('h3', { className: 'm-0', text: s.contingent_setting }),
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
        el('button', { type: 'button', className: 'btn btn-ghost', onClick: closeModal }, s.close_button),
      ),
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
                onClick: () => navigate(`/events/${encodeURIComponent(ev.id)}`),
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
        el('div', { className: 'font-bold', text: s.theme_setting }),
        el(
          'div',
          { className: 'chip-row' },
          el('button', { type: 'button', className: state.prefs.theme === 'system' ? 'chip active' : 'chip', onClick: () => { setTheme('system'); rerender(); } }, s.theme_system),
          el('button', { type: 'button', className: state.prefs.theme === 'light' ? 'chip active' : 'chip', onClick: () => { setTheme('light'); rerender(); } }, icon('sun', 15), s.theme_light),
          el('button', { type: 'button', className: state.prefs.theme === 'dark' ? 'chip active' : 'chip', onClick: () => { setTheme('dark'); rerender(); } }, icon('moon', 15), s.theme_dark),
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
