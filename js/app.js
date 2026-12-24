// Main application shell, hash router, responsive nav, header/footer, and SW registration
import { clear, el, navigate, parseHashRoute } from './utils.js';
import { icon, mountIconSprite } from './icons.js';
import { initStore, state, strings, subscribe, unreadNoticeCount } from './store.js';
import {
  closeModal,
  renderAbout,
  renderAccommodation,
  renderCommittee,
  renderEventDetail,
  renderEvents,
  renderGallery,
  renderHelp,
  renderHome,
  renderLostFound,
  renderMessages,
  renderNoticeDetail,
  renderNotices,
  renderRulesInfo,
  renderSettings,
  renderVenueDetail,
  renderVenues,
} from './pages-public.js';

let waitingWorker = null;
let lastRoutePath = '';

function navItems() {
  const s = strings();
  return [
    { id: 'home', path: '/', label: s.nav_home, icon: 'home', match: (p) => p === '/' },
    { id: 'events', path: '/events', label: s.nav_events, icon: 'calendar', match: (p) => p.startsWith('/events') },
    { id: 'venues', path: '/venues', label: s.nav_venues, icon: 'compass', match: (p) => p.startsWith('/venues') },
    { id: 'notices', path: '/notices', label: s.nav_notices, icon: 'megaphone', match: (p) => p.startsWith('/notices'), badge: unreadNoticeCount() },
    { id: 'help', path: '/help', label: s.nav_help, icon: 'help', match: (p) => ['/help', '/settings', '/accommodation', '/committee', '/rules-info', '/about', '/messages', '/gallery', '/lost-found', '/admin'].some((r) => p.startsWith(r)) },
  ];
}

function desktopExtras() {
  const s = strings();
  return [
    { path: '/gallery', label: s.nav_gallery, icon: 'image' },
    { path: '/lost-found', label: s.nav_lost_found, icon: 'package' },
    { path: '/accommodation', label: s.nav_accommodation, icon: 'building' },
    { path: '/settings', label: s.nav_settings, icon: 'settings' },
  ];
}

function renderShell() {
  const s = strings();
  const route = parseHashRoute();
  const isHome = route.path === '/';
  const items = navItems();

  // Skip link text
  const skip = document.getElementById('skip-link');
  if (skip) skip.textContent = s.skip_to_content;

  // Header: colourful responsive banner ONLY on Home; slim official_header.png on every other page
  const header = document.getElementById('site-header');
  if (header) {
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
          alt: 'Kashi Yuva Mahotsav 2027 — AIU 40th Inter-University North Central Zone Youth Festival, Banaras Hindu University',
        }),
      );
      header.appendChild(pic);
    } else {
      header.appendChild(
        el('img', {
          className: 'official-header-slim',
          src: '/images/official_header.png',
          width: '1200',
          height: '197',
          alt: 'Kashi Yuva Mahotsav 2027 header',
        }),
      );
    }
  }

  // Offline indicator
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

  // Desktop sidebar rail
  const rail = document.getElementById('nav-rail');
  if (rail) {
    clear(rail);
    rail.setAttribute('aria-label', 'Primary navigation');
    rail.appendChild(
      el(
        'a',
        { href: '#/', 'aria-label': s.app_name },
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
      const active = item.match(route.path);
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
      const active = route.path.startsWith(extra.path);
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
  if (dock) {
    clear(dock);
    dock.setAttribute('aria-label', 'Mobile navigation');
    items.forEach((item) => {
      const active = item.match(route.path);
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

  // Main page content
  const main = document.getElementById('main-content');
  if (!main) return;

  const rerender = () => renderShell();
  const [seg0, seg1] = route.parts;

  if (route.path === '/') {
    document.title = `${s.welcome_title} — BHU Varanasi`;
    renderHome(main, rerender);
  } else if (seg0 === 'events' && seg1) {
    document.title = `${s.nav_events} — ${s.welcome_title}`;
    renderEventDetail(main, decodeURIComponent(seg1), rerender);
  } else if (seg0 === 'events') {
    document.title = `${s.nav_events} — ${s.welcome_title}`;
    renderEvents(main, rerender);
  } else if (seg0 === 'venues' && seg1) {
    document.title = `${s.nav_venues} — ${s.welcome_title}`;
    renderVenueDetail(main, decodeURIComponent(seg1));
  } else if (seg0 === 'venues') {
    document.title = `${s.nav_venues} — ${s.welcome_title}`;
    renderVenues(main);
  } else if (seg0 === 'notices' && seg1) {
    document.title = `${s.nav_notices} — ${s.welcome_title}`;
    renderNoticeDetail(main, decodeURIComponent(seg1));
  } else if (seg0 === 'notices') {
    document.title = `${s.nav_notices} — ${s.welcome_title}`;
    renderNotices(main, rerender);
  } else if (seg0 === 'gallery') {
    document.title = `${s.gallery_title} — ${s.welcome_title}`;
    renderGallery(main, rerender);
  } else if (seg0 === 'lost-found') {
    document.title = `${s.lost_found_title} — ${s.welcome_title}`;
    renderLostFound(main, rerender);
  } else if (seg0 === 'accommodation') {
    document.title = `${s.accommodation_title} — ${s.welcome_title}`;
    renderAccommodation(main);
  } else if (seg0 === 'help') {
    document.title = `${s.nav_help} — ${s.welcome_title}`;
    renderHelp(main);
  } else if (seg0 === 'messages') {
    document.title = `${s.messages_title} — ${s.welcome_title}`;
    renderMessages(main, rerender);
  } else if (seg0 === 'committee') {
    document.title = `${s.committee_title} — ${s.welcome_title}`;
    renderCommittee(main, rerender);
  } else if (seg0 === 'rules-info') {
    document.title = `${s.rules_info_title} — ${s.welcome_title}`;
    renderRulesInfo(main);
  } else if (seg0 === 'about') {
    document.title = `${s.about_festival_title} — ${s.welcome_title}`;
    renderAbout(main, rerender);
  } else if (seg0 === 'settings') {
    document.title = `${s.settings_title} — ${s.welcome_title}`;
    renderSettings(main, rerender);
  } else if (seg0 === 'admin' || seg0 === 'staff-login') {
    document.title = `${s.tile_admin} — ${s.welcome_title}`;
    clear(main);
    main.appendChild(el('div', { className: 'fest-card fest-card-pad empty-state', text: s.loading_data }));
    import('./pages-admin.js')
      .then((mod) => {
        if (window.location.hash.startsWith('#/admin') || window.location.hash.startsWith('#/staff-login')) {
          mod.renderAdmin(main, rerender);
        }
      })
      .catch(() => {
        clear(main);
        main.appendChild(
          el(
            'div',
            { className: 'fest-card fest-card-pad empty-state stack-sm' },
            el('p', { className: 'm-0', text: s.staff_login_desc }),
            el('button', { type: 'button', className: 'btn btn-outline', onClick: () => navigate('/') }, s.nav_home),
          ),
        );
      });
  } else {
    navigate('/');
    return;
  }

  // Footer
  const footer = document.getElementById('site-footer');
  if (footer) {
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
        el('a', { href: '#/events', text: s.nav_events }),
        el('a', { href: '#/venues', text: s.nav_venues }),
        el('a', { href: '#/accommodation', text: s.nav_accommodation }),
        el('a', { href: '#/help', text: s.nav_help }),
        el('a', { href: '/privacy.html', text: s.privacy_policy_title }),
      ),
    );
    footer.appendChild(
      el('p', {
        className: 'footer-credit',
        text: 'Kashi Yuva Mahotsav 2027 • Banaras Hindu University, Varanasi • Under the aegis of AIU',
      }),
    );
  }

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

function boot() {
  mountIconSprite();
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
  window.addEventListener('hashchange', renderShell);
  subscribe(() => {
    renderShell();
  });
  void initStore();
  renderShell();
  registerServiceWorker();
}

boot();
