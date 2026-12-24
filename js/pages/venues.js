// Venues list (with interactive coordinate-projected venue map) and venue detail page renderers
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

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAP_W = 680;
const MAP_H = 420;
const MAP_PAD_X = 72;
const MAP_PAD_Y = 54;

let selectedVenueId = '';

function svgEl(tag, attrs = {}, textContent = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    node.setAttribute(k, String(v));
  }
  if (textContent) node.textContent = textContent;
  return node;
}

/**
 * Separates mapped venues (with finite lat/lng) from unmapped venues and projects
 * real latitude/longitude values onto an equirectangular SVG canvas (cos(lat)-corrected).
 * Never invents coordinates for missing entries.
 */
export function projectVenuesToMap(venues, width = MAP_W, height = MAP_H, padX = MAP_PAD_X, padY = MAP_PAD_Y) {
  const mapped = [];
  const unmapped = [];

  for (const v of venues || []) {
    if (hasValidCoordinates(v.lat, v.lng)) {
      mapped.push(v);
    } else {
      unmapped.push(v);
    }
  }

  if (mapped.length === 0) {
    return { points: [], unmapped, scaleMeters: 0, scalePx: 0 };
  }

  const lats = mapped.map((v) => v.lat);
  const lngs = mapped.map((v) => v.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const meanLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const cosLat = Math.cos(meanLatRad) || 1;

  const spanX = Math.max((maxLng - minLng) * cosLat, 0.0005);
  const spanY = Math.max(maxLat - minLat, 0.0005);

  const usableW = Math.max(100, width - padX * 2);
  const usableH = Math.max(100, height - padY * 2);
  const scale = Math.min(usableW / spanX, usableH / spanY);

  const plottedW = spanX * scale;
  const plottedH = spanY * scale;
  const offsetX = padX + (usableW - plottedW) / 2;
  const offsetY = padY + (usableH - plottedH) / 2;

  const rawPoints = mapped.map((v, idx) => {
    const rawX = offsetX + (v.lng - minLng) * cosLat * scale;
    const rawY = offsetY + (maxLat - v.lat) * scale;
    return {
      venue: v,
      index: idx + 1,
      x: rawX,
      y: rawY,
      pinX: rawX,
      pinY: rawY,
    };
  });

  // Gentle visual separation when two distinct buildings sit very close together at map zoom
  const minDist = 30;
  for (let pass = 0; pass < 6; pass += 1) {
    for (let i = 0; i < rawPoints.length; i += 1) {
      for (let j = i + 1; j < rawPoints.length; j += 1) {
        const a = rawPoints[i];
        const b = rawPoints[j];
        const dx = b.pinX - a.pinX;
        const dy = b.pinY - a.pinY;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          const ux = dist > 0.01 ? dx / dist : 1;
          const uy = dist > 0.01 ? dy / dist : 0;
          const push = (minDist - dist) / 2;
          a.pinX = Math.max(padX - 18, Math.min(width - padX + 18, a.pinX - ux * push));
          a.pinY = Math.max(padY - 12, Math.min(height - padY + 12, a.pinY - uy * push));
          b.pinX = Math.max(padX - 18, Math.min(width - padX + 18, b.pinX + ux * push));
          b.pinY = Math.max(padY - 12, Math.min(height - padY + 12, b.pinY + uy * push));
        }
      }
    }
  }

  // Approximate scale bar (~100-500 m) derived from real projection scale
  const metersPerDegLat = 111320;
  const pxPerMeter = scale / metersPerDegLat;
  const targetMeters = [50, 100, 200, 250, 500, 1000].find((m) => m * pxPerMeter >= 55 && m * pxPerMeter <= 170) || 250;
  const scalePx = Math.round(targetMeters * pxPerMeter);

  return {
    points: rawPoints,
    unmapped,
    scaleMeters: targetMeters,
    scalePx: Math.max(40, Math.min(180, scalePx)),
  };
}

function formatCoords(lat, lng) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${ns}, ${Math.abs(lng).toFixed(5)}° ${ew}`;
}

function venueDirectionsHref(venue) {
  const official = safeHttpsUrl(venue.mapsUrl);
  if (official) return official;
  if (hasValidCoordinates(venue.lat, venue.lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${venue.lat},${venue.lng}`;
  }
  return '';
}

function venueEmbedSrc(venue) {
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
        { className: 'row-center text-sm muted-text' },
        icon('pin', 16),
        s.select_venue_prompt,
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
        { className: 'row-wrap' },
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            onClick: () => navigate(`/venues/${encodeURIComponent(venue.id)}`),
          },
          icon('info', 15),
          s.view_details,
        ),
        dirHref
          ? el(
              'a',
              {
                href: dirHref,
                target: '_blank',
                rel: 'noopener noreferrer',
                className: 'btn btn-primary btn-sm',
              },
              icon('nav', 15),
              s.get_directions_google_maps,
            )
          : null,
      ),
    ),
  );
  return panel;
}

function buildInteractiveVenueMap(venues, s) {
  const projection = projectVenuesToMap(venues);
  const { points, unmapped, scaleMeters, scalePx } = projection;

  if (selectedVenueId && !venues.some((v) => v.id === selectedVenueId)) {
    selectedVenueId = '';
  }

  const card = el('section', { className: 'fest-card fest-card-pad stack-sm' });
  card.appendChild(sectionHeader(s.campus_map_title, 'compass', `${points.length}/${venues.length}`));

  const mapWrap = el('div', { className: 'venue-pin-map-wrap' });
  const infoHost = el('div');
  const legendHost = el('div', { className: 'chip-row venue-map-legend', role: 'group', 'aria-label': s.all_venues_heading });
  const iframeDetails = el(
    'details',
    { className: 'accordion-item' },
    el('summary', { className: 'accordion-summary' }, el('span', { text: s.show_google_map_preview }), icon('chevronRight', 16)),
  );
  const iframeBody = el('div', { className: 'accordion-body stack-xs' });
  iframeDetails.appendChild(iframeBody);

  const renderMapIframe = () => {
    clear(iframeBody);
    const active = venues.find((v) => v.id === selectedVenueId) || null;
    const iframeTitle = active ? active.name : s.campus_map_title;
    const src = active
      ? venueEmbedSrc(active)
      : 'https://maps.google.com/maps?q=25.2693,82.9973&z=15&output=embed&iwloc=';
    iframeBody.appendChild(
      el(
        'div',
        { className: 'map-embed-wrap' },
        el('iframe', {
          className: 'map-embed-frame',
          title: iframeTitle,
          src,
          loading: 'lazy',
          referrerpolicy: 'no-referrer-when-downgrade',
        }),
      ),
    );
    const extHref = active
      ? venueDirectionsHref(active)
      : 'https://www.google.com/maps/search/?api=1&query=Banaras+Hindu+University+Varanasi';
    if (extHref) {
      iframeBody.appendChild(
        el(
          'a',
          {
            href: extHref,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn-outline btn-sm',
          },
          icon('external', 15),
          s.open_in_google_maps,
        ),
      );
    }
  };

  iframeDetails.addEventListener('toggle', () => {
    if (iframeDetails.open) renderMapIframe();
  });

  const renderInteractiveState = () => {
    const activeVenue = venues.find((v) => v.id === selectedVenueId) || null;

    // Update SVG pins
    clear(mapWrap);
    const svg = svgEl('svg', {
      class: 'venue-pin-map-svg',
      viewBox: `0 0 ${MAP_W} ${MAP_H}`,
      role: 'region',
      'aria-label': s.campus_map_title,
    });

    // Background + subtle coordinate grid
    svg.appendChild(svgEl('rect', { class: 'venue-map-bg', x: 0, y: 0, width: MAP_W, height: MAP_H, rx: 12 }));
    for (let gx = 80; gx < MAP_W; gx += 80) {
      svg.appendChild(svgEl('line', { class: 'venue-map-grid', x1: gx, y1: 0, x2: gx, y2: MAP_H }));
    }
    for (let gy = 70; gy < MAP_H; gy += 70) {
      svg.appendChild(svgEl('line', { class: 'venue-map-grid', x1: 0, y1: gy, x2: MAP_W, y2: gy }));
    }

    // North indicator
    const compass = svgEl('g', { class: 'venue-map-compass', transform: `translate(${MAP_W - 44}, 38)` });
    compass.appendChild(svgEl('circle', { r: 20, class: 'venue-map-compass-ring' }));
    compass.appendChild(svgEl('polygon', { points: '0,-13 4,-2 -4,-2', class: 'venue-map-compass-arrow' }));
    compass.appendChild(svgEl('text', { x: 0, y: 12, 'text-anchor': 'middle', class: 'venue-map-compass-text' }, 'N'));
    svg.appendChild(compass);

    // Connector line for slightly separated nearby pins to their exact projected dot
    points.forEach((pt) => {
      if (Math.hypot(pt.pinX - pt.x, pt.pinY - pt.y) > 4) {
        svg.appendChild(
          svgEl('line', {
            class: 'venue-map-leader',
            x1: pt.x.toFixed(1),
            y1: pt.y.toFixed(1),
            x2: pt.pinX.toFixed(1),
            y2: pt.pinY.toFixed(1),
          }),
        );
        svg.appendChild(
          svgEl('circle', {
            class: 'venue-map-anchor-dot',
            cx: pt.x.toFixed(1),
            cy: pt.y.toFixed(1),
            r: 3,
          }),
        );
      }
    });

    // Draw inactive markers first so the active marker stays on top
    const ordered = [...points].sort((a, b) => {
      const aAct = a.venue.id === selectedVenueId ? 1 : 0;
      const bAct = b.venue.id === selectedVenueId ? 1 : 0;
      return aAct - bAct;
    });

    ordered.forEach((pt) => {
      const isSelected = pt.venue.id === selectedVenueId;
      const g = svgEl('g', {
        class: isSelected ? 'venue-map-marker is-selected' : 'venue-map-marker',
        role: 'button',
        tabindex: '0',
        'aria-label': `${pt.index}. ${pt.venue.name}`,
        'aria-pressed': isSelected ? 'true' : 'false',
        transform: `translate(${pt.pinX.toFixed(1)}, ${pt.pinY.toFixed(1)})`,
      });
      // Pin circle + halo
      g.appendChild(svgEl('circle', { class: 'venue-map-pin-halo', r: isSelected ? 22 : 18 }));
      g.appendChild(svgEl('circle', { class: 'venue-map-pin-circle', r: isSelected ? 16 : 14 }));
      g.appendChild(
        svgEl(
          'text',
          { class: 'venue-map-pin-label', x: 0, y: 5, 'text-anchor': 'middle' },
          String(pt.index),
        ),
      );

      // Short, non-overlapping label anchor (place west-side pin of a close pair on the left)
      const hasCloseEastNeighbor = points.some(
        (other) =>
          other !== pt &&
          other.pinX > pt.pinX &&
          other.pinX - pt.pinX < 60 &&
          Math.abs(other.pinY - pt.pinY) < 40,
      );
      const placeLeft = hasCloseEastNeighbor || pt.pinX > MAP_W * 0.56;
      const lx = placeLeft ? -22 : 22;
      const shortName = pt.venue.name.length > 26 ? `${pt.venue.name.slice(0, 24)}…` : pt.venue.name;
      g.appendChild(
        svgEl(
          'text',
          {
            class: isSelected ? 'venue-map-text is-selected' : 'venue-map-text',
            x: lx,
            y: 4,
            'text-anchor': placeLeft ? 'end' : 'start',
          },
          shortName,
        ),
      );

      const selectThis = () => {
        selectedVenueId = pt.venue.id;
        renderInteractiveState();
        if (iframeDetails.open) renderMapIframe();
      };
      g.addEventListener('click', selectThis);
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectThis();
        }
      });
      svg.appendChild(g);
    });

    // Scale bar (bottom left)
    if (scaleMeters > 0 && scalePx > 0) {
      const sy = MAP_H - 22;
      const sx = 24;
      const scaleGroup = svgEl('g', { class: 'venue-map-scale' });
      scaleGroup.appendChild(svgEl('line', { x1: sx, y1: sy, x2: sx + scalePx, y2: sy, class: 'venue-map-scale-line' }));
      scaleGroup.appendChild(svgEl('line', { x1: sx, y1: sy - 5, x2: sx, y2: sy + 3, class: 'venue-map-scale-line' }));
      scaleGroup.appendChild(svgEl('line', { x1: sx + scalePx, y1: sy - 5, x2: sx + scalePx, y2: sy + 3, class: 'venue-map-scale-line' }));
      scaleGroup.appendChild(
        svgEl(
          'text',
          { x: sx + scalePx / 2, y: sy - 8, 'text-anchor': 'middle', class: 'venue-map-scale-text' },
          scaleMeters >= 1000 ? `${scaleMeters / 1000} km` : `${scaleMeters} m`,
        ),
      );
      svg.appendChild(scaleGroup);
    }

    mapWrap.appendChild(svg);

    // Update legend selector buttons
    clear(legendHost);
    points.forEach((pt) => {
      const active = pt.venue.id === selectedVenueId;
      legendHost.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: active ? 'chip active' : 'chip',
            'aria-pressed': active ? 'true' : 'false',
            onClick: () => {
              selectedVenueId = pt.venue.id;
              renderInteractiveState();
              if (iframeDetails.open) renderMapIframe();
            },
          },
          `${pt.index}. ${pt.venue.name}`,
        ),
      );
    });

    // Update selected venue panel (directly below map — never obscures pins)
    clear(infoHost);
    infoHost.appendChild(buildSelectedVenuePanel(activeVenue, s));
  };

  if (points.length > 0) {
    renderInteractiveState();
    card.appendChild(mapWrap);
    card.appendChild(legendHost);
    card.appendChild(infoHost);
    card.appendChild(iframeDetails);
  } else {
    card.appendChild(
      el('div', { className: 'fest-card fest-card-muted fest-card-pad text-sm muted-text', text: s.missing_coordinates_note }),
    );
  }

  if (unmapped.length > 0) {
    card.appendChild(
      el(
        'div',
        { className: 'stack-xs' },
        el('div', { className: 'text-sm font-bold text-primary', text: s.unmapped_venues_heading }),
        el(
          'div',
          { className: 'chip-row' },
          ...unmapped.map((v) =>
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-outline btn-sm',
                onClick: () => navigate(`/venues/${encodeURIComponent(v.id)}`),
              },
              icon('pin', 14),
              v.name,
            ),
          ),
        ),
      ),
    );
  }

  return card;
}

export function renderVenues(container) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.nav_venues, false),
    buildInteractiveVenueMap(state.venues, s),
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
