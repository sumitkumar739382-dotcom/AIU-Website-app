// Venues list (Google Maps embed with venue selector) and venue detail page renderers
import { clear, el, hasValidCoordinates, navigate, safeHttpsUrl } from '../utils.js';
import { icon } from '../icons.js';
import { getVenuePhotoUrl } from '../static-content.js';
import { state, strings } from '../store.js';
import {
  cardKeyActivate,
  liveStatusBadge,
  pageTopBar,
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
        { className: 'row-between-wrap' },
        el(
          'div',
          { className: 'row-center text-sm muted-text flex-1' },
          icon('pin', 16),
          el('span', { text: s.select_venue_prompt }),
        ),
        el(
          'a',
          {
            href: BHU_CAMPUS_MAPS_URL,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn-primary',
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
            venue.capacity > 0 ? el('span', { text: `• ${venue.capacity} seats` }) : null,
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

  const card = el('section', { className: 'fest-card fest-card-pad stack-sm' });
  card.appendChild(sectionHeader(s.campus_map_title, 'compass', String(venues.length)));

  const selectorRow = el('div', {
    className: 'chip-row venue-map-legend',
    role: 'group',
    'aria-label': s.all_venues_heading,
  });

  const iframe = el('iframe', {
    className: 'map-embed-frame map-embed-frame-lg',
    title: s.campus_map_title,
    src: BHU_CAMPUS_EMBED_URL,
    loading: 'lazy',
    referrerpolicy: 'no-referrer-when-downgrade',
    allowfullscreen: '',
  });
  const mapWrap = el('div', { className: 'map-embed-wrap' }, iframe);
  const infoHost = el('div');

  const updateSelection = () => {
    const activeVenue = venues.find((v) => v.id === selectedVenueId) || null;
    const nextSrc = venueEmbedSrc(activeVenue);
    const nextTitle = activeVenue ? `${activeVenue.name} — Google Maps` : s.campus_map_title;

    if (iframe.getAttribute('src') !== nextSrc) {
      iframe.setAttribute('src', nextSrc);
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

  updateSelection();

  card.appendChild(selectorRow);
  card.appendChild(mapWrap);
  card.appendChild(infoHost);

  return card;
}

export function renderVenues(container) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.nav_venues, false),
    buildGoogleVenueMap(state.venues, s),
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
            role: 'button',
            tabIndex: 0,
            onClick: () => navigate(`/venues/${encodeURIComponent(v.id)}`),
            onKeydown: cardKeyActivate(() => navigate(`/venues/${encodeURIComponent(v.id)}`)),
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
          el('h2', { className: 'card-heading', text: v.name }),
          el('p', { className: 'm-0 text-sm muted-text', text: v.description || s.to_be_announced }),
          el('div', { className: 'text-sm font-bold text-primary' }, s.view_details),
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
      howToReach ? el('p', { className: 'muted-text text-sm m-0', text: `${s.how_to_reach_heading}: ${howToReach}` }) : null,
      dirHref
        ? el(
            'a',
            {
              href: dirHref,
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
