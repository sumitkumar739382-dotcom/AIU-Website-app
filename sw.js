/* Service Worker for Kashi Yuva Mahotsav 2027 — Offline-first static PWA */
const SHELL_CACHE = 'kym-2027-v32';
const DATA_CACHE = 'kym-2027-data-v1';
const IMG_CACHE = 'kym-2027-img-v1';
const MAX_IMG_ENTRIES = 80;

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/offline.html',
  '/404.html',
  '/privacy.html',
  '/favicon.ico',
  '/manifest.webmanifest',
  '/css/fonts.css',
  '/css/style.css',
  '/js/config.js',
  '/js/utils.js',
  '/js/icons.js',
  '/js/i18n.js',
  '/js/static-content.js',
  '/js/api.js',
  '/js/store.js',
  '/js/pages/common.js',
  '/js/pages/home.js',
  '/js/pages/events.js',
  '/js/pages/venues.js',
  '/js/pages/notices.js',
  '/js/pages/gallery.js',
  '/js/pages/lost-found.js',
  '/js/pages/accommodation.js',
  '/js/pages/help.js',
  '/js/pages/info.js',
  '/js/pages/settings.js',
  '/js/pages-admin.js',
  '/js/app.js',
  '/data/aiu_unifest_content.json',
  '/data/official_fest_data.json',
  '/images/banner-desktop.webp',
  '/images/banner-mobile.webp',
  '/images/official_header.png',
  '/images/official_footer.png',
  '/images/launcher_emblem.jpg',
  '/images/img_bhu_hero_banner.webp',
  '/images/img_cultural_music_dance.webp',
  '/images/img_theatre_literary_arts.webp',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-512-maskable.png',
  '/icons/apple-touch-icon.png',
  '/fonts/noto-sans-devanagari-devanagari-400.woff2',
  '/fonts/noto-sans-devanagari-devanagari-600.woff2',
  '/fonts/noto-sans-devanagari-devanagari-700.woff2',
  '/fonts/noto-sans-devanagari-latin-400.woff2',
  '/fonts/noto-sans-devanagari-latin-600.woff2',
  '/fonts/noto-sans-devanagari-latin-700.woff2',
  '/fonts/playfair-display-latin-600.woff2',
  '/fonts/playfair-display-latin-700.woff2',
  '/fonts/plus-jakarta-sans-latin-400.woff2',
  '/fonts/plus-jakarta-sans-latin-500.woff2',
  '/fonts/plus-jakarta-sans-latin-600.woff2',
  '/fonts/plus-jakarta-sans-latin-700.woff2',
];

const PUBLIC_SUPABASE_TABLES = [
  '/rest/v1/venues',
  '/rest/v1/events',
  '/rest/v1/event_slots',
  '/rest/v1/notices',
  '/rest/v1/contingents',
  '/rest/v1/festival_contacts',
  '/rest/v1/highlights',
  '/rest/v1/gallery_images',
  '/rest/v1/performances',
  '/rest/v1/app_config',
];

function isNeverCache(req, url) {
  if (req.method !== 'GET') return true;
  if (url.pathname.includes('/auth/')) return true;
  if (url.pathname.includes('/rpc/')) return true;
  if (url.pathname.includes('/rest/v1/staff')) return true;
  if (url.pathname.includes('/rest/v1/audit_log')) return true;
  if (url.pathname.includes('/rest/v1/imports')) return true;
  if (url.pathname.includes('/rest/v1/lost_found')) return true;
  if (url.pathname.includes('/functions/v1/')) return true;
  if (url.pathname.includes('/storage/v1/object/sign/')) return true;
  if (url.hostname === 'challenges.cloudflare.com') return true;
  if (url.hostname === 'script.google.com' || url.hostname === 'script.googleusercontent.com') return true;
  return false;
}

function isPublicSupabaseRead(url) {
  if (!url.hostname.endsWith('.supabase.co')) return false;
  return PUBLIC_SUPABASE_TABLES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}?`));
}

function isImageRequest(req, url) {
  if (req.destination === 'image') return true;
  return /\.(png|jpg|jpeg|webp|gif|svg|ico)$/i.test(url.pathname);
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    const excess = keys.length - maxEntries;
    for (let i = 0; i < excess; i += 1) {
      await cache.delete(keys[i]);
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))),
    ),
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, DATA_CACHE, IMG_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'CLEAR_DATA_CACHE') {
    event.waitUntil(caches.delete('kym-2027-data-v1'));
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (isNeverCache(req, url)) return;

  // Navigation requests: network first, cached page, then /offline.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (url.origin === self.location.origin && !/\.[a-z0-9]+$/i.test(url.pathname)) {
            return (await caches.match('/index.html')) || (await caches.match('/offline.html'));
          }
          if (url.pathname === '/' || url.pathname === '/index.html') {
            return (await caches.match('/index.html')) || (await caches.match('/offline.html'));
          }
          return (await caches.match('/offline.html')) || Response.error();
        }),
    );
    return;
  }

  // Public Supabase REST reads: stale-while-revalidate
  if (isPublicSupabaseRead(url)) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => null);
        return cached || (await networkPromise) || Response.error();
      }),
    );
    return;
  }

  // Images: cache-first with entry cap
  if (isImageRequest(req, url)) {
    event.respondWith(
      caches.open(IMG_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res.ok || res.type === 'opaque') {
            cache.put(req, res.clone()).then(() => trimCache(IMG_CACHE, MAX_IMG_ENTRIES));
          }
          return res;
        } catch {
          return cached || Response.error();
        }
      }),
    );
    return;
  }

  // Same-origin runtime config: network-first so updated Supabase settings take effect immediately
  if (url.origin === self.location.origin && url.pathname === '/js/config.js') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || Response.error())),
    );
    return;
  }

  // Same-origin immutable fonts: cache-first
  if (url.origin === self.location.origin && url.pathname.startsWith('/fonts/')) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Same-origin static assets (CSS, JS, JSON): stale-while-revalidate for fast offline load + fresh updates
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => null);
        return cached || (await networkPromise) || Response.error();
      }),
    );
  }
});
