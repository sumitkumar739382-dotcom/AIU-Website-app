// Venues list and venue detail page renderers
import { clear, el, navigate, safeHttpsUrl } from '../utils.js';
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
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${venue.name}, Banaras Hindu University, Varanasi`)}&z=16&output=embed`;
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
