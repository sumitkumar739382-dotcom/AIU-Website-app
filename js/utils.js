// Safe DOM creation, escaping, URL validation, dates, and .ics export

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

export function safeTelHref(phone) {
  const clean = String(phone || '').replace(/[^0-9+]/g, '');
  return clean ? `tel:${clean}` : '';
}

export function safeMailtoHref(email, subject = '') {
  const clean = String(email || '').trim();
  if (!clean || !clean.includes('@')) return '';
  return subject
    ? `mailto:${clean}?subject=${encodeURIComponent(subject)}`
    : `mailto:${clean}`;
}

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
        node.setAttribute(key, String(val));
      }
    }
  }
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

export function clear(node) {
  while (node && node.firstChild) {
    node.removeChild(node.firstChild);
  }
  return node;
}

export const DAY_DATES = {
  1: '06-01-2027',
  2: '07-01-2027',
  3: '08-01-2027',
  4: '09-01-2027',
  5: '10-01-2027',
};

export function startTimeToMinutes(time) {
  const raw = String(time || '').trim();
  const m = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  let h = Number(m[1]);
  const min = Number(m[2]);
  const amPm = (m[3] || '').toUpperCase();
  if (amPm === 'AM' && h === 12) h = 0;
  else if (amPm === 'PM' && h !== 12) h += 12;
  return h * 60 + min;
}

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

export function formatBrochureTiming(ev, tba = 'To be announced') {
  if (ev.minMinutes != null && ev.maxMinutes != null) {
    return `${ev.minMinutes}–${ev.maxMinutes} mins`;
  }
  if (ev.maxMinutes != null) {
    return `Up to ${ev.maxMinutes} mins`;
  }
  if (ev.durationMin > 0) {
    return `${ev.durationMin} mins`;
  }
  return tba;
}

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function downloadEventIcs(ev, venueName) {
  const dayNum = ev.day > 0 ? ev.day : 1;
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

export function getDriveThumbnailUrl(urlOrPath, width = 800) {
  const s = String(urlOrPath || '');
  const m = s.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) {
    return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w${width}`;
  }
  return s;
}

export function maskPhone(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return clean.slice(0, 2) + '*'.repeat(Math.max(2, clean.length - 4)) + clean.slice(-2);
}

export function parseHashRoute() {
  const raw = window.location.hash || '#/';
  const clean = raw.startsWith('#') ? raw.slice(1) : raw;
  const path = clean.startsWith('/') ? clean : `/${clean}`;
  const trimmed = path.length > 1 ? path.replace(/\/+$/, '') : '/';
  const parts = trimmed.split('/').filter(Boolean);
  return { path: trimmed, parts };
}

export function navigate(path) {
  const target = path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
}

export function isStrongStaffPassword(pw) {
  const s = String(pw || '');
  return s.length >= 12 && /[A-Za-z]/.test(s) && /[0-9]/.test(s);
}
