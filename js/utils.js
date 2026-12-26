// @ts-check
// Safe DOM creation, URL validation, phone sanitisation, dates, and .ics export

/**
 * Validates that a URL string uses the HTTPS protocol.
 * @param {string | null | undefined} url
 * @returns {string}
 */
export function safeHttpsUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Validates that a media URL is either an HTTPS URL or a safe same-origin root-relative path.
 * Rejects http:, javascript:, data:, and protocol-relative (//) URLs.
 * @param {string | null | undefined} url
 * @returns {string}
 */
export function safeMediaUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/')) {
    if (clean.startsWith('//') || clean.includes('\\') || /[\x00-\x1f]/.test(clean)) return '';
    return clean;
  }
  return safeHttpsUrl(clean);
}

/**
 * Validates that a Google Apps Script Web App URL uses HTTPS on an allowed Google Apps Script host.
 * @param {string | null | undefined} url
 * @returns {string}
 */
export function safeAppsScriptUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.hostname !== 'script.google.com' && parsed.hostname !== 'script.googleusercontent.com') {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Sanitises a phone number string for use in a tel: href.
 * @param {string | null | undefined} phone
 * @returns {string}
 */
export function safeTelHref(phone) {
  const clean = String(phone || '').replace(/[^0-9+]/g, '');
  return clean ? `tel:${clean}` : '';
}

/**
 * Builds a mailto: href with an optional encoded subject line.
 * @param {string | null | undefined} email
 * @param {string} [subject]
 * @returns {string}
 */
export function safeMailtoHref(email, subject = '') {
  const clean = String(email || '').trim();
  if (!clean || !clean.includes('@')) return '';
  return subject
    ? `mailto:${clean}?subject=${encodeURIComponent(subject)}`
    : `mailto:${clean}`;
}

/**
 * Creates a DOM element safely without innerHTML.
 * @param {string} tag
 * @param {Record<string, any>} [attrs]
 * @param {...any} children
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === 'object') {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === null || val === undefined || val === false) continue;
      if (key === 'className') {
        node.className = String(val);
      } else if (key === 'text') {
        node.textContent = String(val);
      } else if (key === 'dataset' && typeof val === 'object') {
        for (const [dk, dv] of Object.entries(val)) {
          node.dataset[dk] = String(dv);
        }
      } else if (key.startsWith('on') && typeof val === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (val === true) {
        node.setAttribute(key, '');
      } else {
        const attrName =
          key === 'htmlFor' ? 'for' : key === 'tabIndex' ? 'tabindex' : key === 'maxLength' ? 'maxlength' : key === 'minLength' ? 'minlength' : key;
        node.setAttribute(attrName, String(val));
      }
    }
  }
  /** @param {any} child */
  const append = (child) => {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(append);
    } else if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  };
  children.forEach(append);
  return node;
}

/**
 * Removes all child nodes from a DOM element.
 * @param {Element | null | undefined} node
 * @returns {Element | null | undefined}
 */
export function clear(node) {
  while (node && node.firstChild) {
    node.removeChild(node.firstChild);
  }
  return node;
}

/** @type {string[]} */
export const EVENT_CATEGORIES = [
  'Music',
  'Dance',
  'Theatre',
  'Literary',
  'Fine Arts',
  'Miscellaneous',
];

/**
 * Checks whether an event counts as a competition (excludes Miscellaneous).
 * @param {{ category?: string | null } | null | undefined} ev
 * @returns {boolean}
 */
export function isCompetitionEvent(ev) {
  return String(ev?.category || '').trim() !== 'Miscellaneous';
}

/**
 * Converts a category name to a safe CSS/data slug.
 * @param {string | null | undefined} category
 * @returns {string}
 */
export function categorySlug(category) {
  return String(category || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** @type {Record<number, string>} */
export const DAY_DATES = {
  1: '06-01-2027',
  2: '07-01-2027',
  3: '08-01-2027',
  4: '09-01-2027',
  5: '10-01-2027',
};

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTHS_HI = [
  'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
];

/**
 * Formats a festival day number (1–5) or DD-MM-YYYY string into an unambiguous
 * human-readable date such as "6 January 2027" (or "6 जनवरी 2027" in Hindi)
 * without constructing a timezone-sensitive Date object.
 * @param {number | string | null | undefined} dayOrDate
 * @param {string} [lang]
 * @returns {string}
 */
export function formatEventDate(dayOrDate, lang = 'en') {
  const raw =
    typeof dayOrDate === 'number'
      ? DAY_DATES[dayOrDate]
      : /^\d{1,2}$/.test(String(dayOrDate || '').trim())
        ? DAY_DATES[Number(dayOrDate)]
        : String(dayOrDate || '').trim();
  if (!raw) return '';
  const m = raw.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (!m) return '';
  const day = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const year = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return '';
  const months = lang === 'hi' ? MONTHS_HI : MONTHS_EN;
  return `${day} ${months[monthIdx]} ${year}`;
}

/**
 * Parses a time string such as "09:30 AM" or "14:15" into minutes since midnight.
 * Returns Number.MAX_SAFE_INTEGER when invalid or missing.
 * @param {string | null | undefined} time
 * @returns {number}
 */
export function startTimeToMinutes(time) {
  const raw = String(time || '').trim();
  const m = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  let h = Number(m[1]);
  const min = Number(m[2]);
  const amPm = (m[3] || '').toUpperCase();
  if (min < 0 || min > 59) return Number.MAX_SAFE_INTEGER;
  if (amPm) {
    if (h < 1 || h > 12) return Number.MAX_SAFE_INTEGER;
    if (amPm === 'AM' && h === 12) h = 0;
    else if (amPm === 'PM' && h !== 12) h += 12;
  } else if (h < 0 || h > 23) {
    return Number.MAX_SAFE_INTEGER;
  }
  return h * 60 + min;
}

/**
 * Formats a Date or date string for display.
 * @param {Date | string | number | null | undefined} val
 * @param {string} [fallback]
 * @returns {string}
 */
export function formatDisplayDate(val, fallback = 'Just now') {
  if (!val) return fallback;
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Formats an event's allowed duration string.
 * @param {{ minMinutes?: number | null, maxMinutes?: number | null, durationMin?: number }} ev
 * @param {string} [tba]
 * @returns {string}
 */
export function formatBrochureTiming(ev, tba = 'To be announced') {
  const min = ev?.minMinutes != null ? Number(ev.minMinutes) : NaN;
  const max = ev?.maxMinutes != null ? Number(ev.maxMinutes) : NaN;
  const dur = ev?.durationMin != null ? Number(ev.durationMin) : NaN;
  const hasMin = Number.isFinite(min) && min > 0;
  const hasMax = Number.isFinite(max) && max > 0;
  if (hasMin && hasMax) {
    return min === max ? `${min} mins` : `${min}–${max} mins`;
  }
  if (hasMax) {
    return `Up to ${max} mins`;
  }
  if (Number.isFinite(dur) && dur > 0) {
    return `${dur} mins`;
  }
  return tba;
}

/**
 * @param {string | null | undefined} text
 * @returns {string}
 */
function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * @param {number} n
 * @returns {string}
 */
function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Triggers download of an .ics calendar invite for an event (TZID=Asia/Kolkata).
 * @param {{ id: string, title: string, description?: string, day?: number, startTime?: string, durationMin?: number, maxMinutes?: number | null }} ev
 * @param {string} venueName
 * @returns {void}
 */
export function downloadEventIcs(ev, venueName) {
  const dayNum = ev.day && ev.day > 0 ? ev.day : 1;
  const calDay = 6 + Math.min(4, Math.max(0, dayNum - 1));
  const mins = startTimeToMinutes(ev.startTime);
  const startH = mins < Number.MAX_SAFE_INTEGER ? Math.floor(mins / 60) : 9;
  const startM = mins < Number.MAX_SAFE_INTEGER ? mins % 60 : 30;
  const duration = Math.max(30, Number(ev.durationMin || ev.maxMinutes || 60));

  const endTotal = startH * 60 + startM + duration;
  const endDayOffset = Math.floor(endTotal / 1440);
  const endH = Math.floor((endTotal % 1440) / 60);
  const endM = endTotal % 60;

  const dtStart = `202701${pad2(calDay)}T${pad2(startH)}${pad2(startM)}00`;
  const dtEnd = `202701${pad2(calDay + endDayOffset)}T${pad2(endH)}${pad2(endM)}00`;
  const now = new Date();
  const dtStamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kashi Yuva Mahotsav 2027//BHU Varanasi//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Kolkata',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0530',
    'TZOFFSETTO:+0530',
    'TZNAME:IST',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(ev.id)}@kym2027.bhu.ac.in`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=Asia/Kolkata:${dtStart}`,
    `DTEND;TZID=Asia/Kolkata:${dtEnd}`,
    `SUMMARY:${escapeIcsText(ev.title)} - Kashi Yuva Mahotsav 2027`,
    `LOCATION:${escapeIcsText(venueName || 'Banaras Hindu University, Varanasi')}`,
    `DESCRIPTION:${escapeIcsText(ev.description || ev.title)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.id.replace(/[^a-zA-Z0-9_-]/g, '_')}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Converts a Google Drive lh3 URL to a sized thumbnail URL.
 * @param {string | null | undefined} urlOrPath
 * @param {number} [width]
 * @returns {string}
 */
export function getDriveThumbnailUrl(urlOrPath, width = 800) {
  const safe = safeMediaUrl(urlOrPath);
  if (!safe) return '';
  const m = safe.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) {
    const w = Math.max(64, Math.min(2400, Number(width) || 800));
    return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w${w}`;
  }
  return safe;
}

/**
 * Masks the middle characters of a phone number for public display.
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function maskPhone(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return clean.slice(0, 2) + '*'.repeat(Math.max(2, clean.length - 4)) + clean.slice(-2);
}

/**
 * Parses the current URL pathname into a normalized path and segment array.
 * Falls back to legacy #/... hash path if present.
 * @returns {{ path: string, parts: string[] }}
 */
export function parseRoute() {
  const hash = window.location.hash || '';
  const raw = hash.startsWith('#/') ? hash.slice(1) : (window.location.pathname || '/');
  const clean = raw.startsWith('/') ? raw : `/${raw}`;
  const trimmed = clean.length > 1 ? clean.replace(/\/+$/, '') : '/';
  const parts = trimmed.split('/').filter(Boolean);
  return { path: trimmed, parts };
}

/**
 * Navigates to a clean path within the SPA using the History API.
 * @param {string} path
 * @returns {void}
 */
export function navigate(path) {
  const raw = path.startsWith('#') ? path.slice(1) : path;
  const clean = raw.startsWith('/') ? raw : `/${raw}`;
  const target = clean.length > 1 ? clean.replace(/\/+$/, '') : '/';
  if (window.location.pathname !== target || window.location.hash.startsWith('#/')) {
    window.history.pushState(null, '', target);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/**
 * Checks whether a staff password meets minimum complexity rules.
 * @param {string | null | undefined} pw
 * @returns {boolean}
 */
export function isStrongStaffPassword(pw) {
  const s = String(pw || '');
  return s.length >= 8 && /[A-Za-z]/.test(s) && /[0-9]/.test(s);
}

/**
 * Checks whether a normalized route path equals a prefix or is a nested child of it.
 * @param {string} path
 * @param {string} prefix
 * @returns {boolean}
 */
export function matchesRoutePrefix(path, prefix) {
  const p = path && path.length > 1 ? path.replace(/\/+$/, '') : (path || '/');
  const pre = prefix && prefix.length > 1 ? prefix.replace(/\/+$/, '') : (prefix || '/');
  if (pre === '/') return p === '/';
  return p === pre || p.startsWith(`${pre}/`);
}

/**
 * Returns the single navigation item id that should be active for a given route path.
 * Returns null for routes without a dedicated navigation item (e.g. /admin, /staff-login).
 * @param {string} path
 * @returns {string | null}
 */
export function getActiveNavId(path) {
  const p = path && path.length > 1 ? path.replace(/\/+$/, '') : (path || '/');
  if (p === '/') return 'home';
  if (matchesRoutePrefix(p, '/events')) return 'events';
  if (matchesRoutePrefix(p, '/venues')) return 'venues';
  if (matchesRoutePrefix(p, '/notices')) return 'notices';
  if (matchesRoutePrefix(p, '/gallery')) return 'gallery';
  if (matchesRoutePrefix(p, '/lost-found')) return 'lost-found';
  if (matchesRoutePrefix(p, '/accommodation')) return 'accommodation';
  if (matchesRoutePrefix(p, '/settings')) return 'settings';
  if (matchesRoutePrefix(p, '/help')) return 'help';
  return null;
}

/**
 * Checks whether a latitude/longitude pair is present and finite.
 * @param {unknown} lat
 * @param {unknown} lng
 * @returns {boolean}
 */
export function hasValidCoordinates(lat, lng) {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

/**
 * Extracts a validated 11-character YouTube video or live stream ID from an HTTPS YouTube URL
 * or raw 11-character ID. Rejects non-HTTPS schemes, unknown hosts, and malformed IDs.
 * @param {string | null | undefined} input
 * @returns {string}
 */
export function extractYouTubeVideoId(input) {
  const clean = String(input || '').trim();
  if (!clean) return '';
  if (YOUTUBE_ID_RE.test(clean)) return clean;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (!YOUTUBE_HOSTS.has(host)) return '';

    let candidate = '';
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const segs = parsed.pathname.split('/').filter(Boolean);
      candidate = segs[0] || '';
    } else if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v') || '';
    } else {
      const match = parsed.pathname.match(/^\/(?:live|embed|shorts|v)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
      candidate = match ? match[1] : '';
    }
    return YOUTUBE_ID_RE.test(candidate) ? candidate : '';
  } catch {
    return '';
  }
}

/**
 * Builds a privacy-enhanced YouTube autoplay embed URL (muted for reliable browser autoplay).
 * Returns an empty string when input is not a valid YouTube link or ID.
 * @param {string | null | undefined} input
 * @returns {string}
 */
export function youtubeLiveEmbedUrl(input) {
  const id = extractYouTubeVideoId(input);
  if (!id) return '';
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1`;
}

/**
 * Builds a canonical HTTPS YouTube watch URL from a valid link or ID.
 * Returns an empty string when invalid.
 * @param {string | null | undefined} input
 * @returns {string}
 */
export function youtubeWatchUrl(input) {
  const id = extractYouTubeVideoId(input);
  if (!id) return '';
  return `https://www.youtube.com/watch?v=${id}`;
}


