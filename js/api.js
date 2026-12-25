// @ts-check
// Pure fetch client for Supabase REST/Auth/RPC + bundled JSON fallback + Google Apps Script
import {
  DRIVE_UPLOAD_URL,
  INTERNAL_EMAIL_DOMAIN,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  TURNSTILE_SITE_KEY,
} from './config.js';
import { hasValidCoordinates, safeAppsScriptUrl, startTimeToMinutes } from './utils.js';

/**
 * @typedef {{ id: string, title: string, hindiName: string, category: string, description: string, rules: string, judgingCriteria: string, day: number, startTime: string, durationMin: number, venueId: string, maxParticipants: number, maxAccompanists: number, maxTotal: number, minMinutes: number | null, maxMinutes: number | null, setupMinutes: number | null, entriesPerUniversity: number, coordinatorName: string, coordinatorPhone: string, _order?: number }} FestEvent
 * @typedef {{ id: string, name: string, description: string, capacity: number, facilities: string[], liveStatus: string, lat: number | null, lng: number | null, mapX: number | null, mapY: number | null, howToReach: string, mapsUrl: string, coordinatorName: string, directions: any[], qrOnBrochure: boolean }} FestVenue
 * @typedef {{ id: string, title: string, body: string, type: string, eventId: string | null, pinned: boolean, createdBy: string, createdAt: Date | null }} FestNotice
 * @typedef {{ id: string, userId: string, displayName: string, role: string, venueId: string | null, disabled: boolean, mustChangePassword: boolean, createdBy: string, createdAt: Date | null, lastLoginAt: Date | null }} StaffProfile
 * @typedef {{ access_token: string, refresh_token: string, expires_at: number, user: any }} StaffSession
 */

const SESSION_KEY = 'kym_staff_session';
const LAST_ACTIVITY_KEY = 'kym_staff_last_activity';
const DRIVE_CACHE_PREFIX = 'kym_drive_cache_';
const INACTIVITY_LIMIT_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION_PX = 1600;

function baseUrl() {
  return String(SUPABASE_URL || '').trim().replace(/\/+$/, '');
}

export function isSupabaseConfigured() {
  return Boolean(baseUrl() && String(SUPABASE_ANON_KEY || '').trim());
}

export function isTurnstileConfigured() {
  return Boolean(String(TURNSTILE_SITE_KEY || '').trim());
}

export function getLostFoundEndpoint() {
  return isSupabaseConfigured() ? `${baseUrl()}/functions/v1/submit-lost-found` : '';
}

export function getEffectiveDriveUrl(appConfigUrl = '') {
  return safeAppsScriptUrl(DRIVE_UPLOAD_URL || appConfigUrl || '');
}

function normalizeText(v) {
  return String(v || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

// ---------------------------------------------------------------------------
// Bundled JSON Loader & Reconciliation
// ---------------------------------------------------------------------------

let cachedBundlePromise = null;

export async function loadBundledData() {
  if (cachedBundlePromise) return cachedBundlePromise;
  cachedBundlePromise = (async () => {
    const [officialRes, sampleRes] = await Promise.all([
      fetch('/data/aiu_unifest_content.json'),
      fetch('/data/official_fest_data.json'),
    ]);
    if (!officialRes.ok || !sampleRes.ok) {
      throw new Error('Could not load bundled festival data.');
    }
    const officialContent = await officialRes.json();
    const rawSample = await sampleRes.json();

    const specById = new Map((officialContent.events || []).map((s) => [String(s.id || '').toLowerCase(), s]));
    const specByNorm = new Map((officialContent.events || []).map((s) => [normalizeText(s.name), s]));
    const ovByNorm = new Map((officialContent.venues || []).map((v) => [normalizeText(v.name), v]));

    const enrichVenue = (v) => {
      const ov = ovByNorm.get(normalizeText(v.name));
      const coordsOk = hasValidCoordinates(v.lat, v.lng);
      return {
        id: String(v.id || ''),
        name: String(v.name || ''),
        description: String(v.description || ''),
        capacity: Number(v.capacity ?? 0),
        facilities: Array.isArray(v.facilities) ? v.facilities.map(String) : [],
        liveStatus: String(v.liveStatus || ''),
        lat: coordsOk ? Number(v.lat) : null,
        lng: coordsOk ? Number(v.lng) : null,
        mapX: typeof v.mapX === 'number' && Number.isFinite(v.mapX) ? v.mapX : null,
        mapY: typeof v.mapY === 'number' && Number.isFinite(v.mapY) ? v.mapY : null,
        howToReach: String(v.howToReach || ''),
        mapsUrl: v.mapsUrl ? String(v.mapsUrl) : '',
        coordinatorName: String(v.coordinatorName || ''),
        directions: Array.isArray(v.directions) ? v.directions : [],
        qrOnBrochure: Boolean(v.qrOnBrochure ?? ov?.qrOnBrochure ?? false),
      };
    };

    const enrichEvent = (e, idx) => {
      const spec = specById.get(String(e.id || '').toLowerCase()) || specByNorm.get(normalizeText(e.title));
      const rules = e.rules || (spec?.rules ? spec.rules.map((r) => `• ${r}`).join('\n') : '');
      const judging = e.judgingCriteria || (spec?.judging ? spec.judging.map((j) => `• ${j}`).join('\n') : '');
      return {
        id: String(e.id || ''),
        title: String(e.title || ''),
        hindiName: e.hindiName || spec?.hindiName || '',
        category: String(e.category || 'Music'),
        description: String(e.description || ''),
        rules,
        judgingCriteria: judging,
        day: Number(e.day ?? 0),
        startTime: String(e.startTime || ''),
        durationMin: Number(e.durationMin ?? 0),
        venueId: String(e.venueId || ''),
        maxParticipants: Number(e.maxParticipants || spec?.maxParticipants || 0),
        maxAccompanists: Number(e.maxAccompanists || spec?.maxAccompanists || 0),
        maxTotal: Number(e.maxTotal || spec?.maxTotal || 0),
        minMinutes: e.minMinutes ?? spec?.minMinutes ?? null,
        maxMinutes: e.maxMinutes ?? spec?.maxMinutes ?? null,
        setupMinutes: e.setupMinutes ?? spec?.setupMinutes ?? null,
        entriesPerUniversity: Number(e.entriesPerUniversity || spec?.entriesPerUniversity || 0),
        coordinatorName: String(e.coordinatorName || ''),
        coordinatorPhone: String(e.coordinatorPhone || ''),
        _order: idx,
      };
    };

    const venues = (rawSample.venues || []).map(enrichVenue);
    const events = sortEvents((rawSample.events || []).map(enrichEvent));
    const notices = (rawSample.notices || []).map((n) => ({
      id: String(n.id || ''),
      title: String(n.title || ''),
      body: String(n.body || ''),
      type: ['general', 'event', 'alert'].includes(String(n.type)) ? String(n.type) : 'general',
      eventId: n.eventId ? String(n.eventId) : null,
      createdBy: String(n.createdBy || 'official'),
      pinned: Boolean(n.pinned),
      createdAt: n.createdAtMillis ? new Date(n.createdAtMillis) : null,
    }));
    const contingents = (rawSample.contingents || []).map((c) => ({
      id: String(c.id || ''),
      universityName: String(c.universityName || ''),
      state: String(c.state || ''),
      contactPerson: String(c.contactPerson || ''),
    }));
    const emergencyContacts = (rawSample.emergencyContacts || []).map((ec, idx) => ({
      id: String(ec.id || `ec_${idx + 1}`),
      label: String(ec.label || ''),
      phone: String(ec.phone || ''),
      order: Number(ec.order ?? idx),
    }));
    const highlights = (rawSample.highlights || []).map((h, idx) => ({
      id: String(h.id || `h_${idx + 1}`),
      title: String(h.title || ''),
      subtitle: String(h.subtitle || ''),
      eventId: String(h.eventId || ''),
      order: Number(h.order ?? idx),
    }));
    const gallery = (rawSample.gallery || []).map((g, idx) => ({
      id: String(g.id || `gal_${idx + 1}`),
      title: String(g.title || ''),
      caption: String(g.caption || ''),
      day: Number(g.day ?? 1),
      imageKey: String(g.imageKey || 'bhu_hero'),
      featured: Boolean(g.featured),
      order: Number(g.order ?? idx + 1),
    }));
    const performersByEvent = {};
    for (const [evId, arr] of Object.entries(rawSample.performersByEvent || {})) {
      performersByEvent[evId] = (arr || [])
        .map((p, idx) => ({
          id: String(p.id || `p_${idx + 1}`),
          order: Number(p.order ?? idx + 1),
          name: String(p.name || ''),
          university: String(p.university || ''),
          startTime: String(p.startTime || ''),
          endTime: String(p.endTime || ''),
          status: ['upcoming', 'live', 'done'].includes(String(p.status)) ? String(p.status) : 'upcoming',
          notes: String(p.notes || ''),
        }))
        .sort((a, b) => a.order - b.order);
    }

    return {
      officialContent,
      events,
      venues,
      notices,
      contingents,
      emergencyContacts,
      highlights,
      gallery,
      performersByEvent,
    };
  })();
  return cachedBundlePromise;
}

/**
 * Sorts events by festival day (unscheduled last), start time, then original order.
 * @param {FestEvent[]} events
 * @returns {FestEvent[]}
 */
export function sortEvents(events) {
  return [...events].sort((a, b) => {
    const dayA = a.day > 0 ? a.day : 999;
    const dayB = b.day > 0 ? b.day : 999;
    if (dayA !== dayB) return dayA - dayB;
    const minA = startTimeToMinutes(a.startTime);
    const minB = startTimeToMinutes(b.startTime);
    if (minA !== minB) return minA - minB;
    return (a._order ?? 999) - (b._order ?? 999);
  });
}

// ---------------------------------------------------------------------------
// Supabase Row Mappers (reconciling with bundled data)
// ---------------------------------------------------------------------------

export function mapVenueRow(row, bundledById) {
  const id = String(row.id || '');
  const bundled = bundledById.get(id);
  const remoteCoordsOk = hasValidCoordinates(row.lat, row.lng);
  const bundledCoordsOk = hasValidCoordinates(bundled?.lat, bundled?.lng);
  return {
    id,
    name: String(row.name || bundled?.name || ''),
    description: String(row.description || bundled?.description || ''),
    capacity: typeof row.capacity === 'number' ? row.capacity : (bundled?.capacity ?? 0),
    facilities: Array.isArray(row.facilities) && row.facilities.length > 0 ? row.facilities.map(String) : (bundled?.facilities ?? []),
    liveStatus: String(row.live_status || bundled?.liveStatus || 'Open'),
    lat: remoteCoordsOk ? row.lat : (bundledCoordsOk ? bundled.lat : null),
    lng: remoteCoordsOk ? row.lng : (bundledCoordsOk ? bundled.lng : null),
    mapX: typeof row.map_x === 'number' && Number.isFinite(row.map_x) ? row.map_x : (bundled?.mapX ?? null),
    mapY: typeof row.map_y === 'number' && Number.isFinite(row.map_y) ? row.map_y : (bundled?.mapY ?? null),
    howToReach: String(row.how_to_reach || bundled?.howToReach || ''),
    mapsUrl: row.maps_url ? String(row.maps_url) : (bundled?.mapsUrl || ''),
    coordinatorName: String(row.coordinator_name || bundled?.coordinatorName || ''),
    directions: Array.isArray(row.directions) && row.directions.length > 0 ? row.directions : (bundled?.directions ?? []),
    qrOnBrochure: Boolean(bundled?.qrOnBrochure ?? false),
  };
}

export function mapEventRow(row, bundledById, slotByEventId, fallbackOrder = 999) {
  const id = String(row.id || '');
  const bundled = bundledById.get(id);
  const slot = slotByEventId?.get(id);
  return {
    id,
    title: String(row.title || bundled?.title || ''),
    hindiName: String(row.hindi_name || bundled?.hindiName || ''),
    category: String(row.category || bundled?.category || 'Music'),
    description: String(row.description || bundled?.description || ''),
    rules: String(row.rules || bundled?.rules || ''),
    judgingCriteria: String(row.judging_criteria || bundled?.judgingCriteria || ''),
    day: (typeof row.day === 'number' && row.day > 0 ? row.day : undefined) ?? (slot?.day > 0 ? slot.day : undefined) ?? bundled?.day ?? 0,
    startTime: (row.start_time ? String(row.start_time) : undefined) ?? (slot?.startTime ? String(slot.startTime) : undefined) ?? bundled?.startTime ?? '',
    venueId: (row.venue_id ? String(row.venue_id) : undefined) ?? (slot?.venueId ? String(slot.venueId) : undefined) ?? bundled?.venueId ?? '',
    maxParticipants: Number(row.max_participants ?? bundled?.maxParticipants ?? 0),
    maxAccompanists: Number(row.max_accompanists ?? bundled?.maxAccompanists ?? 0),
    maxTotal: Number(row.max_total ?? bundled?.maxTotal ?? 0),
    minMinutes: row.min_minutes != null ? Number(row.min_minutes) : (bundled?.minMinutes ?? null),
    maxMinutes: row.max_minutes != null ? Number(row.max_minutes) : (bundled?.maxMinutes ?? null),
    durationMin: (typeof row.duration_min === 'number' && row.duration_min > 0 ? row.duration_min : undefined) ?? bundled?.durationMin ?? 0,
    setupMinutes: row.setup_minutes != null ? Number(row.setup_minutes) : (bundled?.setupMinutes ?? null),
    entriesPerUniversity: Number(row.entries_per_university ?? bundled?.entriesPerUniversity ?? 1),
    coordinatorName: String(row.venue_coordinator_name || bundled?.coordinatorName || ''),
    coordinatorPhone: String(row.venue_coordinator_phone || bundled?.coordinatorPhone || ''),
    _order: bundled?._order ?? fallbackOrder,
  };
}

export function mapNoticeRow(row) {
  return {
    id: String(row.id || ''),
    title: String(row.title || ''),
    body: String(row.body || ''),
    type: ['general', 'event', 'alert'].includes(String(row.type)) ? String(row.type) : 'general',
    eventId: row.event_id ? String(row.event_id) : null,
    pinned: Boolean(row.pinned),
    createdBy: String(row.created_by || ''),
    createdAt: row.created_at ? new Date(row.created_at) : null,
  };
}

export function mapContingentRow(row) {
  return {
    id: String(row.id || ''),
    universityName: String(row.university_name || ''),
    state: String(row.state || ''),
    contactPerson: String(row.professor_name || ''),
  };
}

export function mapStaffRow(row) {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    displayName: String(row.display_name || ''),
    role: String(row.role || 'volunteer'),
    venueId: row.venue_id ? String(row.venue_id) : null,
    disabled: Boolean(row.disabled),
    mustChangePassword: Boolean(row.must_change_password),
    createdBy: row.created_by ? String(row.created_by) : '',
    createdAt: row.created_at ? new Date(row.created_at) : null,
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at) : null,
  };
}

// ---------------------------------------------------------------------------
// Staff Session Management (sessionStorage ONLY + 12h inactivity timeout)
// ---------------------------------------------------------------------------

export function readStoredSession() {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const last = Number(window.sessionStorage.getItem(LAST_ACTIVITY_KEY) || 0);
    if (last > 0 && Date.now() - last > INACTIVITY_LIMIT_MS) {
      clearStoredSession();
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session) {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota issues
  }
}

export function touchSessionActivity() {
  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) {
      window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    }
  } catch {
    // Ignore
  }
}

export function clearStoredSession() {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    // Ignore
  }
}

export function isSessionExpiredByInactivity() {
  const raw = window.sessionStorage.getItem(SESSION_KEY);
  if (!raw) return false;
  const last = Number(window.sessionStorage.getItem(LAST_ACTIVITY_KEY) || 0);
  return last > 0 && Date.now() - last > INACTIVITY_LIMIT_MS;
}

export function translateSupabaseError(err, lang = 'en') {
  const msg = String(err?.message || err || '').toLowerCase();
  const code = String(err?.code || '');
  const isHi = lang === 'hi';
  if (code === '42501' || msg.includes('permission denied') || msg.includes('row-level security')) {
    return isHi
      ? 'आपको यह बदलाव करने की अनुमति नहीं है। कृपया अपनी भूमिका जांचें या पुनः लॉगिन करें।'
      : "You don't have permission to perform this action. Check your role or sign in again.";
  }
  if (msg.includes('jwt') || msg.includes('expired') || msg.includes('unauthorized') || code === '401') {
    return isHi
      ? 'सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।'
      : 'Your session expired. Please sign in again.';
  }
  if (msg.includes('invalid login') || msg.includes('invalid_credentials')) {
    return isHi
      ? 'गलत यूज़र आईडी या पासवर्ड।'
      : 'Invalid User ID or password.';
  }
  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return isHi
      ? 'इंटरनेट कनेक्शन उपलब्ध नहीं है। कृपया पुनः प्रयास करें।'
      : 'Could not reach the server. Check your internet and try again.';
  }
  return isHi ? 'अनुरोध पूरा नहीं हो सका। कृपया पुनः प्रयास करें।' : 'Request could not be completed. Please try again.';
}

async function getValidAccessToken() {
  const session = readStoredSession();
  if (!session) return '';
  const nowSec = Math.floor(Date.now() / 1000);
  if (session.expires_at && session.expires_at - 60 > nowSec) {
    return session.access_token;
  }
  if (!session.refresh_token || !isSupabaseConfigured()) {
    return session.access_token || '';
  }
  try {
    const refreshed = await refreshStaffToken(session.refresh_token);
    return refreshed?.access_token || '';
  } catch {
    clearStoredSession();
    return '';
  }
}

async function restFetch(path, { method = 'GET', body = null, auth = false, prefer = '' } = {}) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured.');
  }
  let bearer = SUPABASE_ANON_KEY;
  if (auth) {
    const staffToken = await getValidAccessToken();
    if (!staffToken) {
      const e = new Error('Unauthorized');
      e.code = '401';
      throw e;
    }
    bearer = staffToken;
  }
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${bearer}`,
  };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (prefer) {
    headers.Prefer = prefer;
  }
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const text = await res.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok) {
    const err = new Error(json?.message || json?.error_description || json?.error || `HTTP ${res.status}`);
    err.code = json?.code || String(res.status);
    throw err;
  }
  return json;
}

// ---------------------------------------------------------------------------
// Public Reads
// ---------------------------------------------------------------------------

/**
 * @param {string} table
 * @param {string} [query]
 */
async function fetchTablePublic(table, query = 'select=*') {
  return restFetch(`/rest/v1/${encodeURIComponent(table)}?${query}`, { method: 'GET', auth: false });
}

export async function fetchAllPublicData(bundled) {
  if (!isSupabaseConfigured()) {
    return {
      source: 'bundled',
      fallbackReason: 'unconfigured',
      venues: bundled.venues,
      events: bundled.events,
      notices: bundled.notices,
      contingents: bundled.contingents,
      emergencyContacts: bundled.emergencyContacts,
      highlights: bundled.highlights,
      gallery: bundled.gallery,
      performersByEvent: bundled.performersByEvent,
      appConfig: {},
    };
  }

  const bundledVenuesById = new Map(bundled.venues.map((v) => [v.id, v]));
  const bundledEventsById = new Map(bundled.events.map((e) => [e.id, e]));

  const results = await Promise.allSettled([
    fetchTablePublic('venues', 'select=*&order=name.asc'),
    fetchTablePublic('events', 'select=*'),
    fetchTablePublic('event_slots', 'select=*'),
    fetchTablePublic('notices', 'select=*&order=pinned.desc,created_at.desc'),
    fetchTablePublic('contingents', 'select=*&order=university_name.asc'),
    fetchTablePublic('festival_contacts', 'select=*&order=position.asc'),
    fetchTablePublic('highlights', 'select=*&order=position.asc'),
    fetchTablePublic('gallery_images', 'select=*&order=day.asc,position.asc'),
    fetchTablePublic('performances', 'select=*&order=position.asc'),
    fetchTablePublic('app_config', 'select=*'),
  ]);

  const ok = (i) => (results[i].status === 'fulfilled' && Array.isArray(results[i].value) ? results[i].value : null);

  const venuesRows = ok(0);
  const eventsRows = ok(1);
  const slotsRows = ok(2);
  const noticesRows = ok(3);
  const contingentsRows = ok(4);
  const contactsRows = ok(5);
  const highlightsRows = ok(6);
  const galleryRows = ok(7);
  const perfRows = ok(8);
  const configRows = ok(9);

  const anyRemote = Boolean(
    venuesRows?.length ||
      eventsRows?.length ||
      noticesRows?.length ||
      contingentsRows?.length ||
      contactsRows?.length ||
      galleryRows?.length ||
      configRows?.length,
  );

  const slotByEventId = new Map();
  if (slotsRows) {
    for (const s of slotsRows) {
      if (!s.event_id) continue;
      if (!slotByEventId.has(s.event_id)) {
        slotByEventId.set(s.event_id, {
          id: s.id,
          day: Number(s.day ?? 0),
          startTime: String(s.start_time || ''),
          venueId: String(s.venue_id || ''),
        });
      }
    }
  }

  const venues = venuesRows && venuesRows.length > 0
    ? venuesRows.map((r) => mapVenueRow(r, bundledVenuesById))
    : bundled.venues;

  const events = eventsRows && eventsRows.length > 0
    ? sortEvents(eventsRows.map((r, i) => mapEventRow(r, bundledEventsById, slotByEventId, 100 + i)))
    : bundled.events;

  const notices = noticesRows && noticesRows.length > 0
    ? noticesRows.map(mapNoticeRow)
    : bundled.notices;

  const contingents = contingentsRows && contingentsRows.length > 0
    ? contingentsRows.map(mapContingentRow)
    : bundled.contingents;

  const emergencyContacts = contactsRows && contactsRows.length > 0
    ? contactsRows.map((r, idx) => ({
        id: String(r.id || `fc_${idx + 1}`),
        label: String(r.label || r.name || ''),
        phone: String(r.phone || ''),
        order: Number(r.position ?? r.display_order ?? idx),
      }))
    : bundled.emergencyContacts;

  const highlights = highlightsRows && highlightsRows.length > 0
    ? highlightsRows.map((r, idx) => ({
        id: String(r.id || `hl_${idx + 1}`),
        title: String(r.title || ''),
        subtitle: String(r.subtitle || ''),
        eventId: String(r.event_id || ''),
        order: Number(r.position ?? r.display_order ?? idx),
      }))
    : bundled.highlights;

  const gallery = galleryRows && galleryRows.length > 0
    ? galleryRows.map((r, idx) => ({
        id: String(r.id || `g_${idx + 1}`),
        title: String(r.title || r.caption || 'Festival Photo'),
        caption: String(r.caption || ''),
        day: Number(r.day ?? 1),
        imageKey: String(r.image_url || r.image_key || 'bhu_hero'),
        storagePath: String(r.storage_path || ''),
        featured: Boolean(r.featured),
        order: Number(r.position ?? r.display_order ?? idx + 1),
      }))
    : bundled.gallery;

  let performersByEvent = bundled.performersByEvent;
  if (perfRows && perfRows.length > 0) {
    const grouped = {};
    for (const p of perfRows) {
      const evId = String(p.event_id || '');
      if (!evId) continue;
      if (!grouped[evId]) grouped[evId] = [];
      grouped[evId].push({
        id: String(p.id || ''),
        order: Number(p.position ?? p.slot_order ?? 1),
        name: String(p.participant_name || p.team_name || ''),
        university: String(p.university_name || ''),
        startTime: String(p.start_time || ''),
        endTime: String(p.end_time || ''),
        status: ['upcoming', 'live', 'done'].includes(String(p.status)) ? String(p.status) : 'upcoming',
        notes: String(p.notes || ''),
      });
    }
    Object.values(grouped).forEach((arr) => arr.sort((a, b) => a.order - b.order));
    performersByEvent = grouped;
  }

  const appConfig = {};
  if (configRows) {
    for (const row of configRows) {
      if (!row.key) continue;
      if (typeof row.value === 'string') {
        appConfig[String(row.key)] = row.value;
      } else if (row.value && typeof row.value === 'object' && typeof row.value.url === 'string') {
        appConfig[String(row.key)] = row.value.url;
      } else if (row.value != null && typeof row.value !== 'object') {
        appConfig[String(row.key)] = String(row.value);
      }
    }
  }

  const anyRejected = results.some((r) => r.status === 'rejected');

  return {
    source: anyRemote ? 'supabase' : 'bundled',
    fallbackReason: anyRemote ? 'none' : (anyRejected ? 'error' : 'empty'),
    venues,
    events,
    notices,
    contingents,
    emergencyContacts,
    highlights,
    gallery,
    performersByEvent,
    appConfig,
  };
}

// ---------------------------------------------------------------------------
// Auth & Staff Profile
// ---------------------------------------------------------------------------

function clearSwDataCache() {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_DATA_CACHE' });
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.active?.postMessage({ type: 'CLEAR_DATA_CACHE' }))
      .catch(() => {});
  } catch {
    // Ignore if service worker unavailable
  }
}

export async function signInStaff(userIdInput, password) {
  if (!isSupabaseConfigured()) {
    throw new Error('Staff sign-in requires SUPABASE_URL and SUPABASE_ANON_KEY in js/config.js.');
  }
  const cleanId = String(userIdInput || '').trim().toLowerCase();
  const email = cleanId.includes('@')
    ? cleanId
    : `${cleanId}@${String(INTERNAL_EMAIL_DOMAIN || 'aiuBHU.internal').toLowerCase()}`;

  const res = await fetch(`${baseUrl()}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    const err = new Error(json?.error_description || json?.msg || 'Invalid User ID or password.');
    err.code = 'invalid_credentials';
    throw err;
  }
  const session = {
    access_token: json.access_token,
    refresh_token: json.refresh_token || '',
    expires_at: json.expires_at || Math.floor(Date.now() / 1000) + Number(json.expires_in || 3600),
    user: json.user || null,
  };
  saveStoredSession(session);
  const staff = await fetchCurrentStaffProfile(session.user?.id);
  if (!staff || staff.disabled) {
    clearStoredSession();
    throw new Error('This staff account is disabled or not registered.');
  }
  clearSwDataCache();
  return { session, staff };
}

export async function refreshStaffToken(refreshToken) {
  if (!isSupabaseConfigured() || !refreshToken) {
    throw new Error('No refresh token available.');
  }
  const res = await fetch(`${baseUrl()}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    clearStoredSession();
    throw new Error('Session expired.');
  }
  const session = {
    access_token: json.access_token,
    refresh_token: json.refresh_token || refreshToken,
    expires_at: json.expires_at || Math.floor(Date.now() / 1000) + Number(json.expires_in || 3600),
    user: json.user || null,
  };
  saveStoredSession(session);
  return session;
}

export async function signOutStaffRemote() {
  const token = await getValidAccessToken().catch(() => '');
  if (token && isSupabaseConfigured()) {
    await fetch(`${baseUrl()}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
    }).catch(() => {});
  }
  clearStoredSession();
  clearSwDataCache();
}

export async function fetchCurrentStaffProfile(userId) {
  const uid = String(userId || readStoredSession()?.user?.id || '').trim();
  if (!uid) return null;
  const rows = await restFetch(`/rest/v1/staff?select=*&id=eq.${encodeURIComponent(uid)}&limit=1`, {
    method: 'GET',
    auth: true,
  });
  return Array.isArray(rows) && rows.length > 0 ? mapStaffRow(rows[0]) : null;
}

export async function changeOwnPassword(newPassword) {
  const token = await getValidAccessToken();
  if (!token || !isSupabaseConfigured()) throw new Error('Unauthorized');
  const res = await fetch(`${baseUrl()}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: newPassword }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.msg || json?.error_description || 'Could not update password.');
  }
  try {
    await restFetch('/rest/v1/rpc/clear_must_change_password', {
      method: 'POST',
      auth: true,
    });
  } catch (err) {
    throw new Error(
      err?.message
        ? `Password was updated, but clearing the password-change prompt failed: ${err.message}`
        : 'Password was updated, but clearing the password-change prompt failed. Please try again or contact an administrator.',
    );
  }
}

// ---------------------------------------------------------------------------
// Admin CRUD & RPC Helpers
// ---------------------------------------------------------------------------

export async function upsertNotice(payload) {
  const isUuid = typeof payload.createdBy === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.createdBy);
  const body = {
    title: payload.title,
    body: payload.body,
    type: payload.type || 'general',
    event_id: payload.eventId || null,
    pinned: Boolean(payload.pinned),
    created_by: isUuid ? payload.createdBy : null,
  };
  if (payload.id) {
    return restFetch(`/rest/v1/notices?id=eq.${encodeURIComponent(payload.id)}`, {
      method: 'PATCH',
      auth: true,
      prefer: 'return=representation',
      body,
    });
  }
  return restFetch('/rest/v1/notices', {
    method: 'POST',
    auth: true,
    prefer: 'return=representation',
    body,
  });
}

export async function deleteNotice(id) {
  return restFetch(`/rest/v1/notices?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function updateEvent(id, fields) {
  const eventBody = {
    title: fields.title,
    hindi_name: fields.hindiName || null,
    category: fields.category,
    description: fields.description,
    rules: fields.rules,
    judging_criteria: fields.judgingCriteria,
    max_participants: Number(fields.maxParticipants || 0),
    max_accompanists: Number(fields.maxAccompanists || 0),
    max_total: Number(fields.maxTotal || 0),
    min_minutes: fields.minMinutes === '' || fields.minMinutes == null ? null : Number(fields.minMinutes),
    max_minutes: fields.maxMinutes === '' || fields.maxMinutes == null ? null : Number(fields.maxMinutes),
    setup_minutes: fields.setupMinutes === '' || fields.setupMinutes == null ? null : Number(fields.setupMinutes),
    entries_per_university: Number(fields.entriesPerUniversity || 1),
    venue_coordinator_name: fields.coordinatorName || '',
    venue_coordinator_phone: fields.coordinatorPhone || '',
  };
  await restFetch(`/rest/v1/events?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    auth: true,
    prefer: 'return=representation',
    body: eventBody,
  });

  // Schedule fields live in event_slots in setup_all.sql
  if (fields.day || fields.startTime || fields.venueId) {
    const existing = await restFetch(
      `/rest/v1/event_slots?select=id&event_id=eq.${encodeURIComponent(id)}&limit=1`,
      { method: 'GET', auth: true },
    );
    const slotBody = {
      event_id: id,
      day: Number(fields.day || 0),
      start_time: String(fields.startTime || ''),
      venue_id: String(fields.venueId || '') || null,
    };
    if (Array.isArray(existing) && existing.length > 0) {
      await restFetch(`/rest/v1/event_slots?id=eq.${encodeURIComponent(existing[0].id)}`, {
        method: 'PATCH',
        auth: true,
        body: slotBody,
      });
    } else {
      await restFetch('/rest/v1/event_slots', {
        method: 'POST',
        auth: true,
        body: slotBody,
      });
    }
  }
}

export async function updateVenue(id, fields) {
  return restFetch(`/rest/v1/venues?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    auth: true,
    prefer: 'return=representation',
    body: {
      name: fields.name,
      description: fields.description,
      capacity: Number(fields.capacity || 0),
      live_status: fields.liveStatus,
      coordinator_name: fields.coordinatorName || '',
      how_to_reach: fields.howToReach || '',
      maps_url: fields.mapsUrl || null,
    },
  });
}

export async function upsertContact(payload) {
  const body = {
    label: payload.label,
    phone: payload.phone,
    position: Number(payload.order || 0),
  };
  if (payload.id) {
    return restFetch(`/rest/v1/festival_contacts?id=eq.${encodeURIComponent(payload.id)}`, {
      method: 'PATCH',
      auth: true,
      prefer: 'return=representation',
      body,
    });
  }
  const newId = `fc_${Date.now()}`;
  return restFetch('/rest/v1/festival_contacts', {
    method: 'POST',
    auth: true,
    prefer: 'return=representation',
    body: { id: newId, ...body },
  });
}

export async function deleteContact(id) {
  return restFetch(`/rest/v1/festival_contacts?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function insertGalleryRow(payload) {
  const imgUrl = String(payload.imageUrl || payload.imageKey || '');
  return restFetch('/rest/v1/gallery_images', {
    method: 'POST',
    auth: true,
    prefer: 'return=representation',
    body: {
      storage_path: String(payload.storagePath || imgUrl),
      image_url: imgUrl,
      caption: payload.caption || payload.title || '',
      day: Math.min(5, Math.max(1, Number(payload.day || 1))),
      event_id: payload.eventId || null,
      position: Number(payload.order || 100),
    },
  });
}

export async function deleteGalleryRow(id) {
  return restFetch(`/rest/v1/gallery_images?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
  });
}

function generateObjectId() {
  if (typeof window !== 'undefined' && window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function encodeStoragePath(path) {
  return String(path || '')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function deleteStorageObject(bucket, storagePath) {
  const clean = String(storagePath || '').trim().replace(/^\/+/, '');
  if (!clean || /^https?:\/\//i.test(clean) || clean.includes('..')) return;
  const token = await getValidAccessToken();
  if (!token || !isSupabaseConfigured()) return;
  await fetch(`${baseUrl()}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeStoragePath(clean)}`, {
    method: 'DELETE',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
  }).catch(() => {});
}

export async function uploadGalleryPhoto(file, { day = 1, caption = '', eventId = null, order = 100 } = {}) {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured.');
  const token = await getValidAccessToken();
  if (!token) throw new Error('Unauthorized');
  const safeDay = Math.min(5, Math.max(1, Number(day || 1)));
  const { blob, mimeType, ext } = await compressImageToBlob(file);
  const storagePath = `day-${safeDay}/${generateObjectId()}.${ext}`;
  const uploadRes = await fetch(`${baseUrl()}/storage/v1/object/gallery/${encodeStoragePath(storagePath)}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': mimeType,
      'x-upsert': 'false',
    },
    body: blob,
  });
  if (!uploadRes.ok) {
    const errJson = await uploadRes.json().catch(() => ({}));
    const err = new Error(errJson?.message || errJson?.error || 'Could not upload photo.');
    err.code = errJson?.statusCode || String(uploadRes.status);
    throw err;
  }
  const imageUrl = `${baseUrl()}/storage/v1/object/public/gallery/${encodeStoragePath(storagePath)}`;
  await insertGalleryRow({
    storagePath,
    imageUrl,
    caption: String(caption || '').trim().slice(0, 120),
    day: safeDay,
    eventId,
    order,
  });
  return { storagePath, imageUrl };
}

export async function deleteGalleryPhoto(id, storagePath = '') {
  await deleteGalleryRow(id);
  const clean = String(storagePath || '').trim();
  if (clean && !/^https?:\/\//i.test(clean) && !clean.startsWith('/')) {
    await deleteStorageObject('gallery', clean);
  }
}

// ---------------------------------------------------------------------------
// Lost & Found (Supabase Edge Function + private "lost-found" bucket)
// ---------------------------------------------------------------------------

export async function fetchPublicLostItems() {
  const endpoint = getLostFoundEndpoint();
  if (!endpoint) return [];
  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      apikey: SUPABASE_ANON_KEY,
    },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Could not load Lost & Found items.');
  }
  return Array.isArray(json.items) ? json.items : [];
}

export async function submitLostFoundReport(fields, photoFile, turnstileToken) {
  const endpoint = getLostFoundEndpoint();
  if (!endpoint) throw new Error('Lost & Found submission is currently unavailable.');
  const kind = fields.kind === 'found' ? 'found' : 'lost';
  const fd = new window.FormData();
  fd.set('kind', kind);
  fd.set('item', String(fields.item || '').trim());
  fd.set('description', String(fields.description || '').trim());
  fd.set('place', String(fields.place || '').trim());
  fd.set('item_date', String(fields.itemDate || '').trim());
  fd.set('reporter_name', String(fields.reporterName || '').trim());
  fd.set('reporter_phone', String(fields.reporterPhone || '').trim());
  fd.set('cf-turnstile-response', String(turnstileToken || '').trim());

  if (photoFile) {
    const { blob, ext } = await compressImageToBlob(photoFile);
    fd.set('photo', blob, `photo.${ext}`);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
    },
    body: fd,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Could not submit your report. Please try again.');
  }
  return json;
}

async function signLostFoundPaths(paths) {
  const map = new Map();
  const cleanPaths = Array.from(new Set(paths.map((p) => String(p || '').trim()).filter(Boolean)));
  if (cleanPaths.length === 0) return map;
  const token = await getValidAccessToken();
  if (!token || !isSupabaseConfigured()) return map;
  const res = await fetch(`${baseUrl()}/storage/v1/object/sign/lost-found`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ expiresIn: 3600, paths: cleanPaths }),
  });
  if (!res.ok) return map;
  const json = await res.json().catch(() => []);
  if (!Array.isArray(json)) return map;
  for (const entry of json) {
    if (!entry?.path || !entry?.signedURL) continue;
    const raw = String(entry.signedURL);
    const full = raw.startsWith('http')
      ? raw
      : `${baseUrl()}/storage/v1${raw.startsWith('/') ? '' : '/'}${raw}`;
    map.set(String(entry.path), full);
  }
  return map;
}

export async function listAdminLostFound() {
  const rows = await restFetch('/rest/v1/lost_found_items?select=*&order=created_at.desc&limit=300', {
    method: 'GET',
    auth: true,
  });
  const list = Array.isArray(rows) ? rows : [];
  const signedMap = await signLostFoundPaths(list.map((r) => r.photo_path).filter(Boolean));
  return list.map((r) => ({
    id: String(r.id || ''),
    kind: r.kind === 'found' ? 'found' : 'lost',
    item: String(r.item || ''),
    description: String(r.description || ''),
    place: String(r.place || ''),
    itemDate: r.item_date ? String(r.item_date) : '',
    reporterName: r.reporter_name ? String(r.reporter_name) : '',
    reporterPhone: r.reporter_phone ? String(r.reporter_phone) : '',
    photoPath: r.photo_path ? String(r.photo_path) : '',
    photoUrl: r.photo_path ? (signedMap.get(String(r.photo_path)) || '') : '',
    status: ['open', 'returned', 'hidden'].includes(String(r.status)) ? String(r.status) : 'open',
    createdAt: r.created_at ? new Date(r.created_at) : null,
  }));
}

export async function updateLostFoundStatus(id, status) {
  if (!['open', 'returned', 'hidden'].includes(status)) {
    throw new Error('Invalid status');
  }
  return restFetch(`/rest/v1/lost_found_items?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    auth: true,
    prefer: 'return=representation',
    body: {
      status,
      updated_at: new Date().toISOString(),
    },
  });
}

export async function deleteLostFoundItem(id, photoPath = '') {
  await restFetch(`/rest/v1/lost_found_items?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
  });
  if (photoPath) {
    await deleteStorageObject('lost-found', photoPath);
  }
}

export async function upsertAppConfig(key, value) {
  return restFetch('/rest/v1/app_config', {
    method: 'POST',
    auth: true,
    prefer: 'resolution=merge-duplicates,return=representation',
    body: { key, value },
  });
}

export async function listStaffAccounts() {
  const rows = await restFetch('/rest/v1/staff?select=*&order=created_at.desc', {
    method: 'GET',
    auth: true,
  });
  return Array.isArray(rows) ? rows.map(mapStaffRow) : [];
}

export async function createStaffAccount({ userId, displayName, password, role }) {
  return restFetch('/rest/v1/rpc/create_staff_account', {
    method: 'POST',
    auth: true,
    body: {
      p_user_id: userId,
      p_display_name: displayName,
      p_password: password,
      p_role: role,
    },
  });
}

export async function resetStaffPassword(staffId, newPassword) {
  return restFetch('/rest/v1/rpc/reset_staff_password', {
    method: 'POST',
    auth: true,
    body: {
      p_staff_id: staffId,
      p_new_password: newPassword,
    },
  });
}

export async function deleteStaffAccount(staffId) {
  return restFetch('/rest/v1/rpc/delete_staff_account', {
    method: 'POST',
    auth: true,
    body: { p_staff_id: staffId },
  });
}

export async function updateStaffAccount(staffId, patch) {
  return restFetch(`/rest/v1/staff?id=eq.${encodeURIComponent(staffId)}`, {
    method: 'PATCH',
    auth: true,
    body: patch,
  });
}

export async function listAuditLogs() {
  const rows = await restFetch('/rest/v1/audit_log?select=*&order=created_at.desc&limit=100', {
    method: 'GET',
    auth: true,
  });
  return Array.isArray(rows) ? rows : [];
}

// ---------------------------------------------------------------------------
// Google Apps Script (Gallery & Lost & Found)
// ---------------------------------------------------------------------------

export function getCachedDriveImages(category) {
  try {
    const raw = window.localStorage.getItem(`${DRIVE_CACHE_PREFIX}${category}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * @param {string} category
 * @param {any[]} images
 */
function setCachedDriveImages(category, images) {
  try {
    window.localStorage.setItem(`${DRIVE_CACHE_PREFIX}${category}`, JSON.stringify(images));
  } catch {
    // Ignore storage quota
  }
}

/**
 * Safely parses JSON from a Google Apps Script response, throwing a clean error if HTML/text is returned.
 * @param {Response} res
 * @param {string} fallbackMsg
 * @returns {Promise<any>}
 */
async function parseJsonResponse(res, fallbackMsg) {
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(fallbackMsg);
  }
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || fallbackMsg);
  }
  return json;
}

export async function fetchDriveImages(webAppUrl, category) {
  const url = safeAppsScriptUrl(webAppUrl);
  if (!url) return [];
  const target = `${url}${url.includes('?') ? '&' : '?'}category=${encodeURIComponent(category)}`;
  const res = await fetch(target);
  const json = await parseJsonResponse(res, 'Could not load Drive images.');
  const list = (json.images || []).filter(
    (item) => (item.category || 'gallery').toLowerCase() === category,
  );
  setCachedDriveImages(category, list);
  return list;
}

/**
 * Compresses a browser image File (JPEG/PNG/WebP) to a JPEG Blob (<= 1600px, <= 2 MB).
 * @param {File} file
 * @returns {Promise<{ blob: Blob, mimeType: string, ext: string }>}
 */
export async function compressImageToBlob(file) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!file || !file.type || !allowed.includes(file.type.toLowerCase())) {
    throw new Error('Please choose a valid image file (JPEG, PNG, or WebP).');
  }
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read the selected image file.'));
      i.src = objUrl;
    });
    const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image compression is not available in this browser.');
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode image.'))),
        'image/jpeg',
        0.8,
      );
    });
    if (blob.size > MAX_UPLOAD_BYTES) {
      throw new Error('Image is still larger than 2 MB after compression. Please pick a smaller image.');
    }
    return { blob, mimeType: 'image/jpeg', ext: 'jpg' };
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Compresses and base64-encodes a browser File for legacy Google Apps Script upload.
 * @param {File} file
 * @returns {Promise<string>}
 */
async function prepareImageForUpload(file) {
  const { blob } = await compressImageToBlob(file);
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const comma = str.indexOf(',');
      resolve(comma >= 0 ? str.slice(comma + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read compressed image.'));
    reader.readAsDataURL(blob);
  });
}

export async function submitLostFound(webAppUrl, file, { status, description, contactName, contactPhone }) {
  const url = safeAppsScriptUrl(webAppUrl);
  if (!url) throw new Error('Lost & Found submission is currently unavailable.');
  const desc = String(description || '').trim();
  const name = String(contactName || '').trim();
  const phone = String(contactPhone || '').trim();
  if (!desc || desc.length > 300) throw new Error('Description is required (max 300 characters).');
  if (!name || name.length > 60) throw new Error('Contact name is required (max 60 characters).');
  if (!phone || phone.length > 20 || !/^[0-9 +\-()]+$/.test(phone)) {
    throw new Error('Enter a valid phone number (max 20 characters).');
  }
  const base64 = await prepareImageForUpload(file);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'submit_lost_found',
      status: status === 'Found' ? 'Found' : 'Lost',
      description: desc,
      contactName: name,
      contactPhone: phone,
      base64,
    }),
  });
  return parseJsonResponse(res, 'Could not submit report.');
}

export async function uploadGallery(webAppUrl, file, { day, caption, featured }) {
  const url = safeAppsScriptUrl(webAppUrl);
  if (!url) throw new Error('Google Drive URL is not configured.');
  const token = await getValidAccessToken();
  if (!token) throw new Error('Unauthorized');
  const base64 = await prepareImageForUpload(file);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'upload_gallery',
      token,
      base64,
      day: Math.min(5, Math.max(1, Number(day || 1))),
      caption: String(caption || '').trim().slice(0, 120),
      featured: Boolean(featured),
    }),
  });
  return parseJsonResponse(res, 'Upload failed.');
}

export async function listAdminDrive(webAppUrl, category) {
  const url = safeAppsScriptUrl(webAppUrl);
  if (!url) throw new Error('Google Drive URL is not configured.');
  const token = await getValidAccessToken();
  if (!token) throw new Error('Unauthorized');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'list_admin', token, category }),
  });
  const json = await parseJsonResponse(res, 'Could not load admin items.');
  return json.images || [];
}

export async function approveDriveItem(webAppUrl, fileId) {
  const url = safeAppsScriptUrl(webAppUrl);
  const token = await getValidAccessToken();
  if (!url || !token) throw new Error('Unauthorized');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'approve', token, fileId }),
  });
  await parseJsonResponse(res, 'Could not approve item.');
}

export async function deleteDriveItem(webAppUrl, fileId) {
  const url = safeAppsScriptUrl(webAppUrl);
  const token = await getValidAccessToken();
  if (!url || !token) throw new Error('Unauthorized');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'delete', token, fileId }),
  });
  await parseJsonResponse(res, 'Could not delete item.');
}
