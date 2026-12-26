// Main application shell, clean History API router, dynamic page imports, SEO meta updates, and SW registration
import { clear, el, getActiveNavId, navigate, parseRoute } from './utils.js';
import { icon, mountIconSprite } from './icons.js';
import { initStore, state, strings, subscribe, unreadNoticeCount } from './store.js';

let waitingWorker = null;
let lastRoutePath = '';
let lastHeaderSig = '';
let lastNavSig = '';
let lastFooterSig = '';
let renderSeq = 0;

const SITE_ORIGIN = 'https://youthfestbhu.vercel.app';

function setMetaAttr(selector, attr, value) {
  const node = document.querySelector(selector);
  if (node) node.setAttribute(attr, value);
}

function updateSeoMeta(path, title, description) {
  document.title = title;
  const canonicalUrl = `${SITE_ORIGIN}${path === '/' ? '/' : path}`;
  setMetaAttr('link[rel="canonical"]', 'href', canonicalUrl);
  setMetaAttr('meta[name="description"]', 'content', description);
  setMetaAttr('meta[property="og:title"]', 'content', title);
  setMetaAttr('meta[property="og:description"]', 'content', description);
  setMetaAttr('meta[property="og:url"]', 'content', canonicalUrl);
  setMetaAttr('meta[name="twitter:title"]', 'content', title);
  setMetaAttr('meta[name="twitter:description"]', 'content', description);
}

function navItems() {
  const s = strings();
  return [
    { id: 'home', path: '/', label: s.nav_home, icon: 'home' },
    { id: 'events', path: '/events', label: s.nav_events, icon: 'calendar' },
    { id: 'venues', path: '/venues', label: s.nav_venues, icon: 'compass' },
    { id: 'notices', path: '/notices', label: s.nav_notices, icon: 'megaphone', badge: unreadNoticeCount() },
    { id: 'help', path: '/help', label: s.nav_help, icon: 'help' },
  ];
}

function desktopExtras() {
  const s = strings();
  return [
    { id: 'gallery', path: '/gallery', label: s.nav_gallery, icon: 'image' },
    { id: 'lost-found', path: '/lost-found', label: s.nav_lost_found, icon: 'package' },
    { id: 'accommodation', path: '/accommodation', label: s.nav_accommodation, icon: 'building' },
    { id: 'settings', path: '/settings', label: s.nav_settings, icon: 'settings' },
  ];
}

function shouldShowFallbackBanner(path) {
  return path === '/' || path === '/events' || path.startsWith('/events/') || path === '/notices' || path.startsWith('/notices/');
}

function resolveRouteConfig(route, s) {
  const [seg0, seg1] = route.parts;
  if (route.path === '/') {
    return {
      title: `${s.welcome_title} — BHU Varanasi`,
      desc: "Official website for Kashi Yuva Mahotsav 2027 — AIU's 40th Inter-University North Central Zone Youth Festival at BHU Varanasi, 6–10 January 2027.",
      load: () => import('./pages/home.js'),
      render: (mod, main, rerender) => mod.renderHome(main, rerender),
    };
  }
  if (seg0 === 'events' && seg1) {
    const id = decodeURIComponent(seg1);
    const ev = state.events.find((e) => e.id === id);
    return {
      title: ev ? `${ev.title} — ${s.welcome_title}` : `${s.nav_events} — ${s.welcome_title}`,
      desc: ev?.description ? ev.description.slice(0, 155) : 'Competition rules, timing, judging criteria, and venue details for Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages/events.js'),
      render: (mod, main, rerender) => mod.renderEventDetail(main, id, rerender),
    };
  }
  if (seg0 === 'events') {
    return {
      title: `${s.nav_events} — ${s.welcome_title}`,
      desc: 'Browse all 27 competitions, schedules, rules, and judging criteria for Kashi Yuva Mahotsav 2027 at BHU Varanasi.',
      load: () => import('./pages/events.js'),
      render: (mod, main, rerender) => mod.renderEvents(main, rerender),
    };
  }
  if (seg0 === 'venues' && seg1) {
    const id = decodeURIComponent(seg1);
    const venue = state.venues.find((v) => v.id === id);
    return {
      title: venue ? `${venue.name} — ${s.welcome_title}` : `${s.nav_venues} — ${s.welcome_title}`,
      desc: venue?.description ? venue.description.slice(0, 155) : 'Campus map, facilities, and directions to festival venues at Banaras Hindu University.',
      load: () => import('./pages/venues.js'),
      render: (mod, main) => mod.renderVenueDetail(main, id),
    };
  }
  if (seg0 === 'venues') {
    return {
      title: `${s.nav_venues} — ${s.welcome_title}`,
      desc: 'Interactive Google Map and guide to all official festival venues across Banaras Hindu University, Varanasi.',
      load: () => import('./pages/venues.js'),
      render: (mod, main) => mod.renderVenues(main),
    };
  }
  if (seg0 === 'notices' && seg1) {
    const id = decodeURIComponent(seg1);
    const notice = state.notices.find((n) => n.id === id);
    return {
      title: notice ? `${notice.title} — ${s.welcome_title}` : `${s.nav_notices} — ${s.welcome_title}`,
      desc: notice?.body ? notice.body.slice(0, 155) : 'Official festival notice and announcement from Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages/notices.js'),
      render: (mod, main) => mod.renderNoticeDetail(main, id),
    };
  }
  if (seg0 === 'notices') {
    return {
      title: `${s.nav_notices} — ${s.welcome_title}`,
      desc: 'Latest official announcements, schedule updates, and alerts for Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages/notices.js'),
      render: (mod, main, rerender) => mod.renderNotices(main, rerender),
    };
  }
  if (seg0 === 'gallery') {
    return {
      title: `${s.gallery_title} — ${s.welcome_title}`,
      desc: 'Day-wise photos from Kashi Yuva Mahotsav 2027 at Banaras Hindu University, Varanasi.',
      load: () => import('./pages/gallery.js'),
      render: (mod, main, rerender) => mod.renderGallery(main, rerender),
    };
  }
  if (seg0 === 'lost-found') {
    return {
      title: `${s.lost_found_title} — ${s.welcome_title}`,
      desc: 'Report or browse lost items during Kashi Yuva Mahotsav 2027 at Banaras Hindu University.',
      load: () => import('./pages/lost-found.js'),
      render: (mod, main, rerender) => mod.renderLostFound(main, rerender),
    };
  }
  if (seg0 === 'accommodation') {
    return {
      title: `${s.accommodation_title} — ${s.welcome_title}`,
      desc: 'Assigned BHU hostels and Google Maps directions for Kashi Yuva Mahotsav 2027 contingents.',
      load: () => import('./pages/accommodation.js'),
      render: (mod, main) => mod.renderAccommodation(main),
    };
  }
  if (seg0 === 'help') {
    return {
      title: `${s.nav_help} — ${s.welcome_title}`,
      desc: 'Official festival contacts, BHU emergency numbers, and FAQs for Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages/help.js'),
      render: (mod, main) => mod.renderHelp(main),
    };
  }
  if (seg0 === 'messages') {
    return {
      title: `${s.messages_title} — ${s.welcome_title}`,
      desc: 'Official welcome messages from AIU and BHU dignitaries for Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages/info.js'),
      render: (mod, main, rerender) => mod.renderMessages(main, rerender),
    };
  }
  if (seg0 === 'committee') {
    return {
      title: `${s.committee_title} — ${s.welcome_title}`,
      desc: 'Organising committee, core committee, and developer team for Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages/info.js'),
      render: (mod, main, rerender) => mod.renderCommittee(main, rerender),
    };
  }
  if (seg0 === 'rules-info') {
    return {
      title: `${s.rules_info_title} — ${s.welcome_title}`,
      desc: 'Eligibility, contingent rules, accommodation, medical, discipline, and appeals for UNIFEST 2027.',
      load: () => import('./pages/info.js'),
      render: (mod, main) => mod.renderRulesInfo(main),
    };
  }
  if (seg0 === 'about') {
    return {
      title: `${s.about_festival_title} — ${s.welcome_title}`,
      desc: 'About the Association of Indian Universities (AIU), Banaras Hindu University (BHU), and Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages/info.js'),
      render: (mod, main, rerender) => mod.renderAbout(main, rerender),
    };
  }
  if (seg0 === 'settings') {
    return {
      title: `${s.settings_title} — ${s.welcome_title}`,
      desc: 'Manage your saved schedule, language preference, contingent selection, and offline app installation.',
      load: () => import('./pages/settings.js'),
      render: (mod, main, rerender) => mod.renderSettings(main, rerender),
    };
  }
  if (seg0 === 'admin' || seg0 === 'staff-login') {
    return {
      title: `${s.tile_admin} — ${s.welcome_title}`,
      desc: 'Authorised staff portal for Kashi Yuva Mahotsav 2027.',
      load: () => import('./pages-admin.js'),
      render: (mod, main, rerender) => mod.renderAdmin(main, rerender),
    };
  }
  return null;
}

function renderShell() {
  const s = strings();
  const route = parseRoute();
  const isHome = route.path === '/';
  const activeNavId = getActiveNavId(route.path);
  const items = navItems();
  const currentSeq = ++renderSeq;

  const skip = document.getElementById('skip-link');
  if (skip) skip.textContent = s.skip_to_content;

  // Header: colourful responsive banner ONLY on Home; aligned slim official_header.png on every other page
  const header = document.getElementById('site-header');
  const headerSig = isHome ? 'home' : 'slim';
  if (header && headerSig !== lastHeaderSig) {
    lastHeaderSig = headerSig;
    header.classList.toggle('official-page-header-slim', !isHome);
    clear(header);
    if (isHome) {
      const pic = el(
        'picture',
        { className: 'official-header-picture' },
        el('source', {
          media: '(min-width: 768px)',
          srcset: '/images/banner-desktop.webp',
          type: 'image/webp',
          width: '1920',
          height: '1080',
        }),
        el('img', {
          className: 'official-header-home',
          src: '/images/banner-mobile.webp',
          width: '1200',
          height: '800',
          fetchpriority: 'high',
          alt: 'Kashi Yuva Mahotsav 2027 — AIU 40th Inter-University North Central Zone Youth Festival, Banaras Hindu University',
        }),
      );
      header.appendChild(pic);
    } else {
      header.appendChild(
        el(
          'div',
          { className: 'official-header-slim-wrap' },
          el('img', {
            className: 'official-header-slim',
            src: '/images/official_header.png',
            width: '1024',
            height: '197',
            alt: 'Kashi Yuva Mahotsav 2027 — AIU 40th Inter-University North Central Zone Youth Festival, Banaras Hindu University',
          }),
        ),
      );
    }
  }

  // Offline & Fallback schedule indicators
  const offlineBanner = document.getElementById('offline-banner');
  if (offlineBanner) {
    if (state.online) {
      offlineBanner.classList.add('hidden');
    } else {
      clear(offlineBanner);
      offlineBanner.appendChild(icon('wifiOff', 16));
      offlineBanner.appendChild(document.createTextNode(s.offline_notice));
      offlineBanner.classList.remove('hidden');
    }
  }

  const fallbackBanner = document.getElementById('fallback-banner');
  if (fallbackBanner) {
    if (
      state.online &&
      !state.loading &&
      state.source !== 'supabase' &&
      shouldShowFallbackBanner(route.path)
    ) {
      const msg =
        state.fallbackReason === 'unconfigured'
          ? s.fallback_notice_unconfigured
          : s.fallback_notice;
      clear(fallbackBanner);
      fallbackBanner.appendChild(icon('info', 16));
      fallbackBanner.appendChild(document.createTextNode(msg));
      fallbackBanner.classList.remove('hidden');
    } else {
      fallbackBanner.classList.add('hidden');
    }
  }

  const unread = unreadNoticeCount();
  const navSig = `${state.prefs.lang}|${activeNavId || ''}|${unread}`;

  // Desktop sidebar rail
  const rail = document.getElementById('nav-rail');
  if (rail && navSig !== lastNavSig) {
    clear(rail);
    rail.setAttribute('aria-label', s.primary_nav_label);
    rail.appendChild(
      el(
        'a',
        { href: '/', className: 'nav-rail-brand-link', 'aria-label': s.app_name },
        el('img', {
          src: '/images/launcher_emblem.jpg',
          alt: s.app_name,
          className: 'nav-rail-brand',
          width: '56',
          height: '56',
        }),
      ),
    );
    items.forEach((item) => {
      const active = activeNavId === item.id;
      rail.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: active ? 'nav-rail-item active' : 'nav-rail-item',
            'aria-current': active ? 'page' : false,
            onClick: () => navigate(item.path),
          },
          el(
            'span',
            { className: 'nav-icon-wrap' },
            icon(item.icon, 20),
            item.badge > 0 ? el('span', { className: 'badge-dot', text: item.badge > 9 ? '9+' : String(item.badge) }) : null,
          ),
          el('span', { text: item.label }),
        ),
      );
    });
    rail.appendChild(el('div', { className: 'divider' }));
    desktopExtras().forEach((extra) => {
      const active = activeNavId === extra.id;
      rail.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: active ? 'nav-rail-item active' : 'nav-rail-item',
            'aria-current': active ? 'page' : false,
            onClick: () => navigate(extra.path),
          },
          icon(extra.icon, 18),
          el('span', { text: extra.label }),
        ),
      );
    });
  }

  // Mobile bottom dock
  const dock = document.getElementById('bottom-dock');
  if (dock && navSig !== lastNavSig) {
    clear(dock);
    dock.setAttribute('aria-label', s.mobile_nav_label);
    items.forEach((item) => {
      const active = activeNavId === item.id;
      dock.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: active ? 'bottom-dock-item active' : 'bottom-dock-item',
            'aria-current': active ? 'page' : false,
            onClick: () => navigate(item.path),
          },
          el(
            'span',
            { className: 'nav-icon-wrap' },
            icon(item.icon, 20),
            item.badge > 0 ? el('span', { className: 'badge-dot', text: item.badge > 9 ? '9+' : String(item.badge) }) : null,
          ),
          el('span', { text: item.label }),
        ),
      );
    });
  }
  lastNavSig = navSig;

  // Footer
  const footer = document.getElementById('site-footer');
  if (footer && state.prefs.lang !== lastFooterSig) {
    lastFooterSig = state.prefs.lang;
    clear(footer);
    footer.appendChild(
      el('img', {
        src: '/images/official_footer.png',
        alt: 'Varanasi ghats skyline',
        className: 'footer-skyline-img',
        width: '1024',
        height: '120',
        loading: 'lazy',
      }),
    );
    footer.appendChild(
      el(
        'div',
        { className: 'footer-links' },
        el('a', { href: '/events', text: s.nav_events }),
        el('a', { href: '/venues', text: s.nav_venues }),
        el('a', { href: '/accommodation', text: s.nav_accommodation }),
        el('a', { href: '/help', text: s.nav_help }),
        el('a', { href: '/privacy.html', text: s.privacy_policy_title }),
      ),
    );
    footer.appendChild(
      el('p', {
        className: 'footer-credit',
        text: '© 2027 Office of the Dean of Students, Banaras Hindu University, Varanasi · Kashi Yuva Mahotsav 2027',
      }),
    );
  }

  // Main page content via dynamic import()
  const main = document.getElementById('main-content');
  if (!main) return;

  const routeCfg = resolveRouteConfig(route, s);
  if (!routeCfg) {
    navigate('/');
    return;
  }

  updateSeoMeta(route.path, routeCfg.title, routeCfg.desc);
  const rerender = () => renderShell();

  routeCfg
    .load()
    .then((mod) => {
      if (currentSeq !== renderSeq) return;
      routeCfg.render(mod, main, rerender);
    })
    .catch(() => {
      if (currentSeq !== renderSeq) return;
      clear(main);
      main.appendChild(
        el(
          'div',
          { className: 'fest-card fest-card-pad empty-state stack-sm' },
          el('h1', { className: 'card-heading', text: s.app_name }),
          el('p', { className: 'muted-text m-0', text: s.empty_results }),
          el('button', { type: 'button', className: 'btn btn-outline', onClick: () => navigate('/') }, s.nav_home),
        ),
      );
    });

  if (route.path !== lastRoutePath) {
    lastRoutePath = route.path;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function showUpdateToast(worker) {
  waitingWorker = worker;
  const toast = document.getElementById('update-toast');
  if (!toast) return;
  const s = strings();
  clear(toast);
  toast.appendChild(el('span', { className: 'text-sm font-semibold', text: s.update_available }));
  toast.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        onClick: () => {
          if (waitingWorker) {
            waitingWorker.postMessage({ type: 'SKIP_WAITING' });
          } else {
            window.location.reload();
          }
        },
      },
      s.reload_btn,
    ),
  );
  toast.classList.remove('hidden');
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting) showUpdateToast(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateToast(nw);
            }
          });
        });
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {});

    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  });
}

function handleSpaLinkClick(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const target = e.target instanceof Element ? e.target.closest('a[href]') : null;
  if (!target) return;
  if (target.hasAttribute('download')) return;
  const tgt = target.getAttribute('target');
  if (tgt && tgt !== '_self') return;
  const rawHref = target.getAttribute('href') || '';
  if (!rawHref || rawHref.startsWith('#') && !rawHref.startsWith('#/')) return;
  let url;
  try {
    url = new URL(rawHref, window.location.origin);
  } catch {
    return;
  }
  if (url.origin !== window.location.origin) return;
  if (/\.[a-z0-9]+$/i.test(url.pathname)) return;
  e.preventDefault();
  navigate(url.hash.startsWith('#/') ? url.hash.slice(1) : url.pathname);
}

function redirectLegacyHash() {
  const hash = window.location.hash || '';
  if (!hash.startsWith('#/')) return;
  const clean = hash.slice(1).replace(/\/+$/, '') || '/';
  window.history.replaceState(null, '', clean);
}

function boot() {
  mountIconSprite();
  redirectLegacyHash();
  document.addEventListener('click', handleSpaLinkClick);
  window.addEventListener('popstate', renderShell);
  subscribe(() => {
    renderShell();
  });
  void initStore();
  renderShell();
  registerServiceWorker();
}

boot();
