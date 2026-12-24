// Reactive app state, localStorage preferences, theme, toasts, offline & install state
import { getStrings } from './i18n.js';
import {
  clearStoredSession,
  fetchAllPublicData,
  fetchCurrentStaffProfile,
  getEffectiveDriveUrl,
  isSessionExpiredByInactivity,
  loadBundledData,
  readStoredSession,
  touchSessionActivity,
} from './api.js';

const PREFS_KEY = 'kym_prefs_v1';
const LOCKOUT_KEY = 'kym_staff_lockout_v1';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

const defaultPrefs = {
  lang: 'en',
  theme: 'system', // 'system' | 'light' | 'dark'
  savedEventIds: [],
  readNoticeIds: [],
  myContingentId: '',
};

function loadPrefs() {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...defaultPrefs };
    const p = JSON.parse(raw);
    return {
      lang: p.lang === 'hi' ? 'hi' : 'en',
      theme: ['light', 'dark', 'system'].includes(p.theme) ? p.theme : 'system',
      savedEventIds: Array.isArray(p.savedEventIds) ? p.savedEventIds.map(String) : [],
      readNoticeIds: Array.isArray(p.readNoticeIds) ? p.readNoticeIds.map(String) : [],
      myContingentId: typeof p.myContingentId === 'string' ? p.myContingentId : '',
    };
  } catch {
    return { ...defaultPrefs };
  }
}

function savePrefs(prefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export const RoleGuard = {
  canAccessAdmin(role, disabled) {
    return !disabled && ['official', 'organiser', 'developer', 'super_admin', 'volunteer'].includes(role);
  },
  canManageContent(role, disabled) {
    return !disabled && ['official', 'organiser', 'developer', 'super_admin'].includes(role);
  },
  canManageStaff(role, disabled) {
    return !disabled && ['developer', 'super_admin'].includes(role);
  },
};

export const state = {
  prefs: loadPrefs(),
  loading: true,
  source: 'bundled',
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  officialContent: null,
  events: [],
  venues: [],
  notices: [],
  contingents: [],
  emergencyContacts: [],
  highlights: [],
  gallery: [],
  performersByEvent: {},
  appConfig: {},
  staff: null,
  staffChecked: false,
  deferredInstallPrompt: null,
  isStandalone: false,
  isIos: false,
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch {
      // Keep other subscribers healthy
    }
  });
}

export function strings() {
  return getStrings(state.prefs.lang);
}

export function driveUrl() {
  return getEffectiveDriveUrl(state.appConfig.drive_upload_url || state.appConfig.drive_gallery_url || '');
}

export function applyTheme() {
  const pref = state.prefs.theme;
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = pref === 'dark' ? 'dark' : pref === 'light' ? 'light' : (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.lang = state.prefs.lang === 'hi' ? 'hi' : 'en';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', resolved === 'dark' ? '#170b0d' : '#80181b');
  }
}

export function setLanguage(lang) {
  state.prefs.lang = lang === 'hi' ? 'hi' : 'en';
  savePrefs(state.prefs);
  applyTheme();
  notify();
}

export function setTheme(theme) {
  state.prefs.theme = ['light', 'dark', 'system'].includes(theme) ? theme : 'system';
  savePrefs(state.prefs);
  applyTheme();
  notify();
}

export function toggleSavedEvent(eventId) {
  const id = String(eventId || '');
  const idx = state.prefs.savedEventIds.indexOf(id);
  const s = strings();
  if (idx >= 0) {
    state.prefs.savedEventIds.splice(idx, 1);
    showToast(s.removed_from_schedule);
  } else {
    state.prefs.savedEventIds.push(id);
    showToast(s.saved_in_schedule);
  }
  savePrefs(state.prefs);
  notify();
}

export function markNoticeRead(noticeId) {
  const id = String(noticeId || '');
  if (!id || state.prefs.readNoticeIds.includes(id)) return;
  state.prefs.readNoticeIds.push(id);
  savePrefs(state.prefs);
  notify();
}

export function markAllNoticesRead() {
  const allIds = state.notices.map((n) => n.id);
  const merged = new Set([...state.prefs.readNoticeIds, ...allIds]);
  state.prefs.readNoticeIds = Array.from(merged);
  savePrefs(state.prefs);
  notify();
}

export function unreadNoticeCount() {
  const read = new Set(state.prefs.readNoticeIds);
  return state.notices.filter((n) => !read.has(n.id)).length;
}

export function setMyContingent(id) {
  state.prefs.myContingentId = String(id || '');
  savePrefs(state.prefs);
  notify();
}

export function setStaff(staff) {
  state.staff = staff || null;
  state.staffChecked = true;
  notify();
}

export function clearStaff() {
  clearStoredSession();
  state.staff = null;
  state.staffChecked = true;
  notify();
}

// Failed login lockout (5 attempts -> 15 min)
export function getLockoutState() {
  try {
    const raw = window.localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return { attempts: 0, lockedUntil: 0 };
    const p = JSON.parse(raw);
    const lockedUntil = Number(p.lockedUntil || 0);
    if (lockedUntil > 0 && Date.now() >= lockedUntil) {
      window.localStorage.removeItem(LOCKOUT_KEY);
      return { attempts: 0, lockedUntil: 0 };
    }
    return { attempts: Number(p.attempts || 0), lockedUntil };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

export function recordFailedLogin() {
  const cur = getLockoutState();
  const attempts = cur.attempts + 1;
  const lockedUntil = attempts >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
  try {
    window.localStorage.setItem(LOCKOUT_KEY, JSON.stringify({ attempts, lockedUntil }));
  } catch {
    // Ignore
  }
  return { attempts, lockedUntil };
}

export function resetLoginLockout() {
  try {
    window.localStorage.removeItem(LOCKOUT_KEY);
  } catch {
    // Ignore
  }
}

let toastTimer = null;
export function showToast(message) {
  const host = document.getElementById('toast-host');
  if (!host) return;
  host.textContent = String(message || '');
  host.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    host.classList.add('hidden');
  }, 3200);
}

export async function refreshData() {
  const bundled = await loadBundledData();
  state.officialContent = bundled.officialContent;
  try {
    const remote = await fetchAllPublicData(bundled);
    state.source = remote.source;
    state.events = remote.events;
    state.venues = remote.venues;
    state.notices = remote.notices;
    state.contingents = remote.contingents;
    state.emergencyContacts = remote.emergencyContacts;
    state.highlights = remote.highlights;
    state.gallery = remote.gallery;
    state.performersByEvent = remote.performersByEvent;
    state.appConfig = remote.appConfig || {};
  } catch {
    state.source = 'bundled';
    state.events = bundled.events;
    state.venues = bundled.venues;
    state.notices = bundled.notices;
    state.contingents = bundled.contingents;
    state.emergencyContacts = bundled.emergencyContacts;
    state.highlights = bundled.highlights;
    state.gallery = bundled.gallery;
    state.performersByEvent = bundled.performersByEvent;
    state.appConfig = {};
  }
  state.loading = false;
  notify();
}

export async function initStore() {
  state.isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  state.isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');

  applyTheme();

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) {
      mq.addEventListener('change', () => {
        if (state.prefs.theme === 'system') applyTheme();
      });
    }
  }

  window.addEventListener('online', () => {
    state.online = true;
    notify();
    void refreshData();
  });
  window.addEventListener('offline', () => {
    state.online = false;
    notify();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    state.deferredInstallPrompt = null;
    state.isStandalone = true;
    notify();
  });

  // Track staff activity for 12h auto-logout
  ['click', 'keydown', 'scroll'].forEach((evt) => {
    window.addEventListener(evt, () => {
      if (state.staff && isSessionExpiredByInactivity()) {
        clearStaff();
        showToast('Session expired after 12 hours of inactivity.');
      } else if (state.staff) {
        touchSessionActivity();
      }
    }, { passive: true });
  });

  // Load bundled first so initial render is instant
  try {
    const bundled = await loadBundledData();
    state.officialContent = bundled.officialContent;
    state.events = bundled.events;
    state.venues = bundled.venues;
    state.notices = bundled.notices;
    state.contingents = bundled.contingents;
    state.emergencyContacts = bundled.emergencyContacts;
    state.highlights = bundled.highlights;
    state.gallery = bundled.gallery;
    state.performersByEvent = bundled.performersByEvent;
    state.loading = false;
    notify();
  } catch {
    state.loading = false;
    notify();
  }

  // Restore staff session if valid
  const existing = readStoredSession();
  if (existing) {
    fetchCurrentStaffProfile(existing.user?.id)
      .then((staff) => {
        if (staff && !staff.disabled) {
          setStaff(staff);
        } else {
          clearStaff();
        }
      })
      .catch(() => {
        state.staffChecked = true;
        notify();
      });
  } else {
    state.staffChecked = true;
  }

  // Reconcile with Supabase in background if configured
  void refreshData();
}
