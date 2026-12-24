import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getActiveNavId, hasValidCoordinates, matchesRoutePrefix } from '../js/utils.js';
import { formatVenueCount } from '../js/i18n.js';
import { mapVenueRow } from '../js/api.js';
import {
  BHU_CAMPUS_EMBED_URL,
  BHU_CAMPUS_MAPS_URL,
  venueDirectionsHref,
  venueEmbedSrc,
} from '../js/pages/venues.js';

describe('navigation active-state matching', () => {
  it('matches exact routes and nested paths without prefix collisions', () => {
    assert.equal(matchesRoutePrefix('/', '/'), true);
    assert.equal(matchesRoutePrefix('/events', '/'), false);
    assert.equal(matchesRoutePrefix('/events', '/events'), true);
    assert.equal(matchesRoutePrefix('/events/classical-vocal', '/events'), true);
    assert.equal(matchesRoutePrefix('/events-extra', '/events'), false);
    assert.equal(matchesRoutePrefix('/venues/', '/venues'), true);
  });

  it('highlights only the matching nav item and never highlights Help on unrelated routes', () => {
    assert.equal(getActiveNavId('/'), 'home');
    assert.equal(getActiveNavId('/events'), 'events');
    assert.equal(getActiveNavId('/events/cultural-procession'), 'events');
    assert.equal(getActiveNavId('/venues'), 'venues');
    assert.equal(getActiveNavId('/venues/swatantrata_bhawan'), 'venues');
    assert.equal(getActiveNavId('/notices'), 'notices');
    assert.equal(getActiveNavId('/notices/123'), 'notices');
    assert.equal(getActiveNavId('/gallery'), 'gallery');
    assert.equal(getActiveNavId('/lost-found'), 'lost-found');
    assert.equal(getActiveNavId('/accommodation'), 'accommodation');
    assert.equal(getActiveNavId('/settings'), 'settings');
    assert.equal(getActiveNavId('/help'), 'help');
    assert.equal(getActiveNavId('/admin'), null);
    assert.equal(getActiveNavId('/staff-login'), null);
    assert.equal(getActiveNavId('/committee'), null);
    assert.equal(getActiveNavId('/rules-info'), null);
    assert.equal(getActiveNavId('/about'), null);
    assert.equal(getActiveNavId('/messages'), null);
  });
});

describe('venue coordinates and Google Maps integration', () => {
  it('validates real latitude/longitude values and rejects missing or out-of-range values', () => {
    assert.equal(hasValidCoordinates(25.2607344, 82.994527), true);
    assert.equal(hasValidCoordinates(null, 82.99), false);
    assert.equal(hasValidCoordinates(undefined, undefined), false);
    assert.equal(hasValidCoordinates(NaN, 82.99), false);
    assert.equal(hasValidCoordinates(95, 82.99), false);
    assert.equal(hasValidCoordinates(25.26, 190), false);
    assert.equal(hasValidCoordinates('25.26', '82.99'), false);
  });

  it('never invents fallback coordinates in mapVenueRow when both remote and bundled are missing', () => {
    const mapped = mapVenueRow({ id: 'new_hall', name: 'New Hall' }, new Map());
    assert.equal(mapped.lat, null);
    assert.equal(mapped.lng, null);
  });

  it('builds Google Maps embed and directions URLs for BHU campus and all 5 official venues', () => {
    const data = JSON.parse(fs.readFileSync(new URL('../data/official_fest_data.json', import.meta.url), 'utf8'));
    assert.equal(data.venues.length, 5);

    assert.equal(venueEmbedSrc(null), BHU_CAMPUS_EMBED_URL);
    assert.equal(venueDirectionsHref(null), BHU_CAMPUS_MAPS_URL);
    assert.match(BHU_CAMPUS_EMBED_URL, /^https:\/\/maps\.google\.com\/maps\?/);
    assert.match(BHU_CAMPUS_EMBED_URL, /output=embed/);

    const uniquePairs = new Set();
    for (const v of data.venues) {
      assert.equal(hasValidCoordinates(v.lat, v.lng), true, `Missing coords for ${v.id}`);
      uniquePairs.add(`${v.lat},${v.lng}`);

      const embed = venueEmbedSrc(v);
      assert.equal(embed, `https://maps.google.com/maps?q=${v.lat},${v.lng}&z=17&output=embed&iwloc=`);

      const dir = venueDirectionsHref(v);
      assert.equal(dir, v.mapsUrl);
    }
    assert.equal(uniquePairs.size, 5);

    // Fallback directions without official mapsUrl uses verified coordinates; without either returns empty string
    assert.equal(
      venueDirectionsHref({ id: 'coord_only', name: 'Coord Hall', lat: 25.26, lng: 82.99 }),
      'https://www.google.com/maps/dir/?api=1&destination=25.26,82.99',
    );
    assert.equal(
      venueDirectionsHref({ id: 'missing', name: 'Unmapped Hall', lat: null, lng: null }),
      '',
    );

    // No invented coordinates in embed URL when missing
    const unmappedEmbed = venueEmbedSrc({ id: 'missing', name: 'Unmapped Hall', lat: null, lng: null });
    assert.match(unmappedEmbed, /Unmapped%20Hall/);
    assert.doesNotMatch(unmappedEmbed, /25\.2677/);
  });

  it('contains no custom SVG map code in js/pages/venues.js', () => {
    const src = fs.readFileSync(new URL('../js/pages/venues.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /createElementNS|SVG_NS|projectVenuesToMap|venue-pin-map|venue-map-compass|venue-map-scale/);
  });

  it('labels venue counts clearly in English and Hindi instead of rendering a bare number', () => {
    assert.equal(formatVenueCount('en', 1), '1 venue');
    assert.equal(formatVenueCount('en', 5), '5 venues');
    assert.equal(formatVenueCount('hi', 5), '5 स्थल');
    assert.equal(formatVenueCount('en', -1), '');
    assert.equal(formatVenueCount('en', NaN), '');
    const src = fs.readFileSync(new URL('../js/pages/venues.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /sectionHeader\([^)]*String\(.*venues\.length\)/);
  });
});
