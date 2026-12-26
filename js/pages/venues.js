// Venues list (Google Maps embed with venue selector) and venue detail page renderers
import { clear, el, hasValidCoordinates, navigate, safeHttpsUrl } from '../utils.js';
import { formatVenueCount } from '../i18n.js';
import { icon } from '../icons.js';
import { getVenuePhotoUrl } from '../static-content.js';
import { state, strings } from '../store.js';
import {
  cardKeyActivate,
  createResilientImg,
  liveStatusBadge,
  pageBanner,
  renderBreadcrumb,
  sectionHeader,
} from './common.js';

export const BHU_CAMPUS_EMBED_URL =
  'https://maps.google.com/maps?q=Banaras+Hindu+University,+Varanasi&z=15&output=embed&iwloc=';
export const BHU_CAMPUS_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Banaras+Hindu+University+Varanasi';

let selectedVenueId = '';

function formatCoords(lat, lng) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${ns}, ${Math.abs(lng).toFixed(5)}° ${ew}`;
}

export function venueDirectionsHref(venue) {
  if (!venue) return BHU_CAMPUS_MAPS_URL;
  const official = safeHttpsUrl(venue.mapsUrl);
  if (official) return official;
  if (hasValidCoordinates(venue.lat, venue.lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${venue.lat},${venue.lng}`;
  }
  return '';
}

export function venueEmbedSrc(venue) {
  if (!venue) return BHU_CAMPUS_EMBED_URL;
  if (hasValidCoordinates(venue.lat, venue.lng)) {
    return `https://maps.google.com/maps?q=${venue.lat},${venue.lng}&z=17&output=embed&iwloc=`;
  }
  return `https://maps.google.com/maps?q=${encodeURIComponent(`${venue.name}, Banaras Hindu University, Varanasi`)}&z=16&output=embed&iwloc=`;
}

function buildSelectedVenuePanel(venue, s) {
  const panel = el('div', { className: 'venue-map-info', 'aria-live': 'polite' });

  if (!venue) {
    panel.appendChild(
      el(
        'div',
        { className: 'row-between-wrap venue-map-info-row' },
        el(
          'div',
          { className: 'row-center text-sm muted-text venue-map-prompt' },
          icon('pin', 16),
          el('span', { text: s.select_venue_prompt }),
        ),
        el(
          'a',
          {
            href: BHU_CAMPUS_MAPS_URL,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn-primary venue-map-cta',
          },
          icon('external', 16),
          s.open_in_google_maps,
        ),
      ),
    );
    return panel;
  }

  const coordsValid = hasValidCoordinates(venue.lat, venue.lng);
  const dirHref = venueDirectionsHref(venue);

  panel.appendChild(
    el(
      'div',
      { className: 'stack-sm' },
      el(
        'div',
        { className: 'row-between-wrap' },
        el(
          'div',
          { className: 'stack-xs flex-1' },
          el('h3', { className: 'card-heading', text: venue.name }),
          el(
            'div',
            { className: 'row-wrap text-xs muted-text' },
            coordsValid
              ? el('span', { text: formatCoords(venue.lat, venue.lng) })
              : el('span', { text: s.missing_coordinates_note }),
            venue.capacity > 0 ? el('span', { text: `• ${venue.capacity} ${s.seats_suffix}` }) : null,
          ),
        ),
        liveStatusBadge(venue.liveStatus) || null,
      ),
      el(
        'div',
        { className: 'row-wrap venue-map-actions' },
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-secondary',
            onClick: () => navigate(`/venues/${encodeURIComponent(venue.id)}`),
          },
          icon('info', 16),
          s.view_details,
        ),
        dirHref
          ? el(
              'a',
              {
                href: dirHref,
                target: '_blank',
                rel: 'noopener noreferrer',
                className: 'btn btn-primary',
              },
              icon('external', 16),
              s.open_in_google_maps,
            )
          : null,
      ),
    ),
  );
  return panel;
}

function buildGoogleVenueMap(venues, s) {
  if (selectedVenueId && !venues.some((v) => v.id === selectedVenueId)) {
    selectedVenueId = '';
  }

  const card = el('section', { className: 'editorial-section stack-sm' });
  const venueCountLabel = venues.length > 0 ? formatVenueCount(state.prefs.lang, venues.length) : '';
  card.appendChild(sectionHeader(s.campus_map_title, '', venueCountLabel));

  const selectorRow = el('div', {
    className: 'venue-map-legend',
    role: 'group',
    'aria-label': s.venue_selector_label,
  });

  let loadTimer = null;
  const clearLoadTimer = () => {
    if (loadTimer !== null) {
      window.clearTimeout(loadTimer);
      loadTimer = null;
    }
  };

  const loadingBanner = el(
    'div',
    { className: 'map-loading-bar text-xs muted-text', role: 'status', 'aria-live': 'polite' },
    el('span', { text: s.map_loading }),
  );
  const errorNotice = el(
    'div',
    { className: 'inline-alert row-between-wrap map-slow-alert hidden', role: 'status' },
    el('span', { className: 'text-sm map-slow-alert-text', text: s.map_slow_notice }),
    el(
      'div',
      { className: 'row-wrap' },
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-outline btn-sm',
          onClick: () => {
            const activeVenue = venues.find((v) => v.id === selectedVenueId) || null;
            const target = venueEmbedSrc(activeVenue);
            errorNotice.classList.add('hidden');
            loadingBanner.classList.remove('hidden');
            iframe.setAttribute('src', 'about:blank');
            window.setTimeout(() => {
              iframe.setAttribute('src', target);
              startLoadTimer();
            }, 30);
          },
        },
        s.retry_button,
      ),
      el(
        'a',
        {
          href: BHU_CAMPUS_MAPS_URL,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-primary btn-sm',
        },
        icon('external', 15),
        s.open_in_google_maps,
      ),
    ),
  );

  const startLoadTimer = () => {
    clearLoadTimer();
    loadTimer = window.setTimeout(() => {
      if (!iframe.isConnected) return;
      loadingBanner.classList.add('hidden');
      errorNotice.classList.remove('hidden');
    }, 9000);
  };

  const initialVenue = venues.find((v) => v.id === selectedVenueId) || null;
  const initialSrc = venueEmbedSrc(initialVenue);
  const initialTitle = initialVenue ? `${initialVenue.name} — Google Maps` : s.campus_map_title;

  const iframe = el('iframe', {
    className: 'map-embed-frame map-embed-frame-lg',
    title: initialTitle,
    src: initialSrc,
    loading: 'eager',
    referrerpolicy: 'no-referrer-when-downgrade',
    allowfullscreen: '',
    onLoad: () => {
      if (iframe.getAttribute('src') === 'about:blank') return;
      clearLoadTimer();
      loadingBanner.classList.add('hidden');
      errorNotice.classList.add('hidden');
    },
    onError: () => {
      clearLoadTimer();
      loadingBanner.classList.add('hidden');
      errorNotice.classList.remove('hidden');
    },
  });
  const mapWrap = el('div', { className: 'map-embed-wrap' }, loadingBanner, iframe);
  const infoHost = el('div');

  const updateSelection = () => {
    const activeVenue = venues.find((v) => v.id === selectedVenueId) || null;
    const nextSrc = venueEmbedSrc(activeVenue);
    const nextTitle = activeVenue ? `${activeVenue.name} — Google Maps` : s.campus_map_title;
    const mapExtLink = errorNotice.querySelector('a');
    if (mapExtLink) {
      mapExtLink.setAttribute('href', venueDirectionsHref(activeVenue) || BHU_CAMPUS_MAPS_URL);
    }

    if (iframe.getAttribute('src') !== nextSrc) {
      errorNotice.classList.add('hidden');
      loadingBanner.classList.remove('hidden');
      iframe.setAttribute('src', nextSrc);
      startLoadTimer();
    }
    iframe.setAttribute('title', nextTitle);

    clear(selectorRow);
    selectorRow.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: !activeVenue ? 'chip active' : 'chip',
          'aria-pressed': !activeVenue ? 'true' : 'false',
          onClick: () => {
            selectedVenueId = '';
            updateSelection();
          },
        },
        s.bhu_campus_label,
      ),
    );

    venues.forEach((v) => {
      const isSelected = activeVenue?.id === v.id;
      selectorRow.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: isSelected ? 'chip active' : 'chip',
            'aria-pressed': isSelected ? 'true' : 'false',
            onClick: () => {
              selectedVenueId = v.id;
              updateSelection();
            },
          },
          v.name,
        ),
      );
    });

    clear(infoHost);
    infoHost.appendChild(buildSelectedVenuePanel(activeVenue, s));
  };

  startLoadTimer();
  updateSelection();

  card.appendChild(selectorRow);
  card.appendChild(errorNotice);
  card.appendChild(mapWrap);
  card.appendChild(infoHost);

  return card;
}

export function renderVenues(container) {
  const s = strings();
  const venueCountLabel = state.venues.length > 0 ? formatVenueCount(state.prefs.lang, state.venues.length) : '';
  const root = el(
    'div',
    { className: 'stack-md venues-page' },
    pageBanner({
      title: s.nav_venues,
      subtitle: s.venues_banner_sub,
      kicker: venueCountLabel || s.date_pill,
      image: '/images/img_bhu_hero_banner.webp',
      tone: 'teal',
    }),
    buildGoogleVenueMap(state.venues, s),
    sectionHeader(s.all_venues_heading, '', venueCountLabel),
    el(
      'div',
      { className: 'editorial-grid-2' },
      ...state.venues.map((v) => {
        const photo = getVenuePhotoUrl(v.id);
        const capText = v.capacity > 0 ? `${v.capacity} ${s.seats_suffix}` : s.to_be_announced;
        return el(
          'article',
          {
            className: 'venue-item venue-card',
            role: 'button',
            tabIndex: 0,
            onClick: () => navigate(`/venues/${encodeURIComponent(v.id)}`),
            onKeydown: cardKeyActivate(() => navigate(`/venues/${encodeURIComponent(v.id)}`)),
          },
          el(
            'div',
            { className: 'venue-photo-box venue-photo-hero' },
            createResilientImg({
              src: photo || '/images/img_bhu_hero_banner.webp',
              alt: v.name,
              width: '800',
              height: '450',
              loading: 'lazy',
            }),
            el(
              'div',
              { className: 'venue-photo-overlay' },
              liveStatusBadge(v.liveStatus)
                ? el('div', { className: 'venue-overlay-status' }, liveStatusBadge(v.liveStatus))
                : null,
              el('h2', { className: 'venue-overlay-title', text: v.name }),
              el('span', { className: 'venue-overlay-cap', text: capText }),
            ),
          ),
          el(
            'div',
            { className: 'venue-card-body stack-xs' },
            el('p', { className: 'm-0 text-sm muted-text', text: v.description || s.to_be_announced }),
            el('div', { className: 'text-sm text-link font-semibold', text: `${s.view_details} →` }),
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
        pageBanner({
          title: s.nav_venues,
          subtitle: s.venues_banner_sub,
          image: '/images/img_bhu_hero_banner.webp',
          tone: 'teal',
          showBack: true,
        }),
        el('div', { className: 'fest-card fest-card-pad empty-state', text: s.empty_results }),
      ),
    );
    return;
  }
  const photo = getVenuePhotoUrl(venue.id);
  const howToReach = venue.howToReach || venue.directions?.[0]?.steps?.join(' • ') || '';
  const coordsValid = hasValidCoordinates(venue.lat, venue.lng);
  const dirHref = venueDirectionsHref(venue);
  const travel = state.officialContent?.howToReach;

  const root = el(
    'div',
    { className: 'stack-md' },
    renderBreadcrumb([
      { label: s.nav_home, href: '/' },
      { label: s.nav_venues, href: '/venues' },
      { label: venue.name },
    ]),
    pageBanner({
      title: venue.name,
      subtitle: venue.capacity > 0 ? `${s.capacity_prefix} ${venue.capacity}` : s.to_be_announced,
      kicker: venue.qrOnBrochure ? s.brochure_qr_badge : s.nav_venues,
      image: photo || '/images/img_bhu_hero_banner.webp',
      tone: 'teal',
      showBack: true,
      actions: liveStatusBadge(venue.liveStatus) || null,
    }),
    el('p', { className: 'm-0 leading-relaxed prose-measure', text: venue.description || s.to_be_announced }),
    el(
      'div',
      { className: 'editorial-section stack-xs' },
      el('div', { className: 'text-xs font-bold text-primary', text: s.coordinator_heading }),
      el('div', { className: 'font-bold', text: venue.coordinatorName || s.to_be_announced }),
    ),
    venue.facilities?.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-xs' },
          sectionHeader(s.facilities_heading),
          el('p', { className: 'm-0 text-sm muted-text', text: venue.facilities.join(' · ') }),
        )
      : null,
    el(
      'section',
      { className: 'editorial-section stack-sm' },
      sectionHeader(s.campus_map_title),
      coordsValid
        ? el(
            'div',
            { className: 'stack-xs' },
            el('div', { className: 'text-xs muted-text', text: formatCoords(venue.lat, venue.lng) }),
            el(
              'div',
              { className: 'map-embed-wrap' },
              el('iframe', {
                className: 'map-embed-frame',
                title: venue.name,
                src: venueEmbedSrc(venue),
                loading: 'lazy',
                referrerpolicy: 'no-referrer-when-downgrade',
                allowfullscreen: '',
              }),
            ),
          )
        : el('p', { className: 'muted-text text-sm m-0', text: s.missing_coordinates_note }),
      howToReach ? el('p', { className: 'muted-text text-sm m-0 prose-measure', text: `${s.how_to_reach_heading}: ${howToReach}` }) : null,
      dirHref
        ? el(
            'div',
            {},
            el(
              'a',
              {
                href: dirHref,
                target: '_blank',
                rel: 'noopener noreferrer',
                className: 'btn btn-primary',
              },
              icon('nav', 16),
              s.get_directions_google_maps,
            ),
          )
        : null,
    ),
    venue.directions?.length > 0
      ? el(
          'section',
          { className: 'editorial-section stack-sm' },
          sectionHeader(s.directions_heading),
          el(
            'div',
            { className: 'editorial-list' },
            ...venue.directions.map((dir) =>
              el(
                'div',
                { className: 'editorial-row stack-xs' },
                el('div', { className: 'font-bold', text: state.prefs.lang === 'hi' ? `${dir.from} से` : `From ${dir.from}` }),
                el('ol', { className: 'list-styled prose-measure' }, ...(dir.steps || []).map((step) => el('li', { text: step }))),
              ),
            ),
          ),
        )
      : travel?.options?.length > 0
        ? el(
            'section',
            { className: 'editorial-section stack-xs' },
            sectionHeader(s.travel_routes_heading),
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
