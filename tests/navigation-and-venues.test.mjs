import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getActiveNavId, hasValidCoordinates, matchesRoutePrefix } from '../js/utils.js';
import { mapVenueRow } from '../js/api.js';
import { projectVenuesToMap } from '../js/pages/venues.js';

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

describe('venue coordinates and map projection', () => {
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

  it('keeps distinct verified coordinates for all 5 official venues and separates unmapped venues', () => {
    const data = JSON.parse(fs.readFileSync(new URL('../data/official_fest_data.json', import.meta.url), 'utf8'));
    assert.equal(data.venues.length, 5);

    const uniquePairs = new Set();
    for (const v of data.venues) {
      assert.equal(hasValidCoordinates(v.lat, v.lng), true, `Missing coords for ${v.id}`);
      uniquePairs.add(`${v.lat},${v.lng}`);
    }
    assert.equal(uniquePairs.size, 5);

    const withUnmapped = [
      ...data.venues,
      { id: 'tbd_hall', name: 'TBD Hall', lat: null, lng: null },
    ];
    const proj = projectVenuesToMap(withUnmapped);
    assert.equal(proj.points.length, 5);
    assert.equal(proj.unmapped.length, 1);
    assert.equal(proj.unmapped[0].id, 'tbd_hall');

    // Swatantrata Bhawan (southernmost) must project lower on Y axis (larger y) than K N Udupa (northernmost)
    const sb = proj.points.find((p) => p.venue.id === 'swatantrata_bhawan');
    const knu = proj.points.find((p) => p.venue.id === 'k_n_udupa_auditorium');
    assert.ok(sb && knu);
    assert.ok(sb.y > knu.y, 'Southern venue should have greater SVG y coordinate than northern venue');
  });
});
