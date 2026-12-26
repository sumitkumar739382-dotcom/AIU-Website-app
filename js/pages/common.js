// Shared UI helpers for public page modules (zero innerHTML, zero inline styles, CSP-safe)
import { el, navigate, safeMediaUrl } from '../utils.js';
import { icon } from '../icons.js';
import { state, strings } from '../store.js';

let lastFocusedBeforeModal = null;
let modalKeydownHandler = null;

export function pageTopBar(title, showBack = true) {
  return el(
    'div',
    { className: 'page-top-bar' },
    showBack
      ? el(
          'button',
          {
            type: 'button',
            className: 'icon-btn',
            'aria-label': strings().back_cd,
            onClick: () => (window.history.length > 1 ? window.history.back() : navigate('/')),
          },
          icon('back', 20),
        )
      : null,
    el('h1', { className: 'page-top-title', text: title }),
  );
}

export function pageBanner({
  title,
  subtitle = '',
  kicker = '',
  image = '/images/img_bhu_hero_banner.webp',
  tone = 'violet',
  showBack = false,
  actions = null,
}) {
  const safeImg = safeMediaUrl(image) || '/images/img_bhu_hero_banner.webp';
  return el(
    'header',
    { className: `page-banner page-banner-${tone}` },
    el('img', {
      src: safeImg,
      alt: '',
      className: 'page-banner-bg',
      width: '1200',
      height: '480',
      loading: 'eager',
      decoding: 'async',
      'aria-hidden': 'true',
      referrerpolicy: 'no-referrer',
    }),
    el('div', { className: 'page-banner-scrim', 'aria-hidden': 'true' }),
    el(
      'div',
      { className: 'page-banner-inner' },
      el(
        'div',
        { className: 'page-banner-main' },
        showBack
          ? el(
              'button',
              {
                type: 'button',
                className: 'page-banner-back',
                'aria-label': strings().back_cd,
                onClick: () => (window.history.length > 1 ? window.history.back() : navigate('/')),
              },
              icon('back', 20),
            )
          : null,
        el(
          'div',
          { className: 'page-banner-copy' },
          kicker ? el('span', { className: 'page-banner-kicker', text: kicker }) : null,
          el('h1', { className: 'page-banner-title', text: title }),
          subtitle ? el('p', { className: 'page-banner-sub', text: subtitle }) : null,
        ),
      ),
      actions ? el('div', { className: 'page-banner-actions' }, actions) : null,
    ),
  );
}

export function sectionHeader(title, iconName = '', trailing = '') {
  return el(
    'div',
    { className: 'section-header' },
    el(
      'h2',
      { className: 'section-title' },
      iconName ? icon(iconName, 18) : null,
      title,
    ),
    trailing ? el('span', { className: 'muted-text text-sm font-semibold', text: trailing }) : null,
  );
}

export function liveStatusBadge(status) {
  const s = String(status || '').trim();
  if (!s) return null;
  const low = s.toLowerCase();
  let cls = 'status-label status-open';
  if (low.includes('progress') || low.includes('busy')) cls = 'status-label status-progress';
  else if (low.includes('crowd') || low.includes('full')) cls = 'status-label status-crowded';
  else if (low.includes('clos')) cls = 'status-label status-closed';
  return el('span', { className: cls, text: s });
}

export function infoLine(label, value) {
  if (!value) return null;
  return el(
    'div',
    {},
    el('div', { className: 'text-xs font-bold text-primary', text: label }),
    el('div', { className: 'leading-relaxed', text: value }),
  );
}

export function renderBreadcrumb(items) {
  return el(
    'nav',
    { className: 'breadcrumb-nav', 'aria-label': strings().breadcrumb_label || 'Breadcrumb' },
    el(
      'ol',
      { className: 'breadcrumb' },
      ...items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        if (isLast || !item.href) {
          return el('li', {}, el('span', { 'aria-current': isLast ? 'page' : false, text: item.label }));
        }
        return el('li', {}, el('a', { href: item.href, text: item.label }));
      }),
    ),
  );
}

export function cardKeyActivate(handler) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handler(e);
    }
  };
}

export function openModal(contentEl, wide = false, label = 'Dialog') {
  closeModal(false);
  lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const panel = el(
    'div',
    { className: wide ? 'modal-panel modal-panel-wide' : 'modal-panel' },
    contentEl,
  );
  const backdrop = el(
    'div',
    {
      id: 'active-modal',
      className: 'modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': label,
      onClick: (e) => {
        if (e.target === backdrop) closeModal();
      },
    },
    panel,
  );

  modalKeydownHandler = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = Array.from(
      panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    ).filter((node) => node instanceof HTMLElement && node.offsetParent !== null);
    if (focusables.length === 0) {
      e.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  document.body.appendChild(backdrop);
  document.addEventListener('keydown', modalKeydownHandler);
  const firstBtn = panel.querySelector('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])');
  if (firstBtn instanceof HTMLElement) firstBtn.focus();
}

export function closeModal(restoreFocus = true) {
  if (modalKeydownHandler) {
    document.removeEventListener('keydown', modalKeydownHandler);
    modalKeydownHandler = null;
  }
  const existing = document.getElementById('active-modal');
  if (existing) existing.remove();
  if (restoreFocus && lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
    const target = lastFocusedBeforeModal;
    lastFocusedBeforeModal = null;
    target.focus();
  } else if (restoreFocus) {
    lastFocusedBeforeModal = null;
  }
}

export function createResilientImg({
  src,
  alt,
  width,
  height,
  className = '',
  loading = 'lazy',
  fallbackText = '',
}) {
  const safeSrc = safeMediaUrl(src);
  const makeFallback = () =>
    el(
      'div',
      { className: 'media-fallback', role: 'img', 'aria-label': alt || fallbackText || strings().image_unavailable },
      icon('image', 20),
      el('span', { text: fallbackText || strings().image_unavailable }),
    );
  if (!safeSrc) return makeFallback();
  const img = el('img', {
    src: safeSrc,
    alt: alt || '',
    width,
    height,
    className: className || undefined,
    loading,
    referrerpolicy: 'no-referrer',
    onError: () => {
      if (img.parentNode) {
        img.parentNode.replaceChild(makeFallback(), img);
      }
    },
  });
  return img;
}

export function confirmModal({ title, message, confirmLabel = '', cancelLabel = '', danger = true }) {
  const s = strings();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (accepted) => {
      if (settled) return;
      settled = true;
      closeModal(true);
      resolve(accepted);
    };

    const panel = el(
      'div',
      { className: 'stack-sm' },
      el(
        'div',
        { className: 'row-between' },
        el('h2', { className: 'card-heading', text: title || s.confirm_button }),
        el(
          'button',
          {
            type: 'button',
            className: 'icon-btn',
            'aria-label': s.close_button,
            onClick: () => finish(false),
          },
          icon('close', 20),
        ),
      ),
      message ? el('p', { className: 'm-0 text-sm muted-text leading-relaxed', text: message }) : null,
      el(
        'div',
        { className: 'confirm-actions' },
        el('button', { type: 'button', className: 'btn btn-outline', onClick: () => finish(false) }, cancelLabel || s.cancel_button),
        el(
          'button',
          {
            type: 'button',
            className: danger ? 'btn btn-danger' : 'btn btn-primary',
            onClick: () => finish(true),
          },
          confirmLabel || s.confirm_button,
        ),
      ),
    );

    openModal(panel, false, title || s.confirm_button);
    const activeBackdrop = document.getElementById('active-modal');
    if (activeBackdrop) {
      activeBackdrop.addEventListener('click', (e) => {
        if (e.target === activeBackdrop && !settled) {
          settled = true;
          resolve(false);
        }
      });
    }
    const origKey = modalKeydownHandler;
    if (origKey) {
      document.removeEventListener('keydown', origKey);
      modalKeydownHandler = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
          return;
        }
        origKey(e);
      };
      document.addEventListener('keydown', modalKeydownHandler);
    }
  });
}

export function openLightbox({ badge, imgSrc, title, caption, extraNodes = [] }) {
  openModal(
    el(
      'div',
      { className: 'stack-sm' },
      el(
        'div',
        { className: 'row-between' },
        badge ? el('span', { className: 'meta-line font-bold text-primary', text: badge }) : el('span'),
        el(
          'button',
          {
            type: 'button',
            className: 'icon-btn',
            'aria-label': strings().close_button,
            onClick: () => closeModal(),
          },
          icon('close', 20),
        ),
      ),
      createResilientImg({
        src: imgSrc,
        alt: title || 'Festival image',
        className: 'lightbox-img',
        width: '1200',
        height: '900',
        loading: 'eager',
      }),
      el(
        'div',
        { className: 'stack-xs' },
        title ? el('h2', { className: 'card-heading', text: title }) : null,
        caption ? el('p', { className: 'muted-text text-sm m-0', text: caption }) : null,
        ...extraNodes,
      ),
    ),
    true,
    title || 'Image viewer',
  );
}

export function venueMapById() {
  return new Map(state.venues.map((v) => [v.id, v]));
}

export function openInstallGuide() {
  const s = strings();
  const primaryTip = state.isIos
    ? s.install_guide_ios
    : state.isAndroid
      ? s.install_guide_android
      : s.install_guide_desktop;
  const steps = [primaryTip];
  if (state.isInAppBrowser) steps.push(s.install_guide_inapp);
  if (!state.isIos && !state.isAndroid) {
    steps.push(s.install_guide_android, s.install_guide_ios);
  }

  openModal(
    el(
      'div',
      { className: 'stack-sm' },
      el(
        'div',
        { className: 'row-between' },
        el('h2', { className: 'card-heading', text: s.install_guide_title }),
        el(
          'button',
          {
            type: 'button',
            className: 'icon-btn',
            'aria-label': s.close_button,
            onClick: () => closeModal(),
          },
          icon('close', 20),
        ),
      ),
      el('p', { className: 'm-0 text-sm muted-text', text: s.install_card_sub }),
      el('ol', { className: 'list-styled stack-xs' }, ...steps.map((step) => el('li', { text: step }))),
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-primary btn-full',
          onClick: () => closeModal(),
        },
        s.close_button,
      ),
    ),
    false,
    s.install_guide_title,
  );
}

export function triggerInstallPrompt(rerender) {
  if (!state.deferredInstallPrompt) {
    openInstallGuide();
    return;
  }
  const prompt = state.deferredInstallPrompt;
  prompt.prompt();
  prompt.userChoice
    .catch(() => {})
    .finally(() => {
      state.deferredInstallPrompt = null;
      if (typeof rerender === 'function') rerender();
    });
}

export function buildInstallCard(rerender, compact = false) {
  if (state.isStandalone) return null;
  const s = strings();
  const subText = state.deferredInstallPrompt
    ? s.install_card_sub
    : state.isIos
      ? s.ios_install_hint
      : s.install_card_sub;

  return el(
    'div',
    { className: compact ? 'utility-block install-strip-standalone stack-xs' : 'utility-block stack-xs' },
    el('h2', { className: 'utility-heading', text: s.install_card_title }),
    el('p', { className: 'm-0 text-sm muted-text', text: subText }),
    el(
      'div',
      { className: 'mt-sm' },
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-outline btn-sm',
          onClick: () => triggerInstallPrompt(rerender),
        },
        icon('download', 15),
        s.install_app,
      ),
    ),
  );
}
