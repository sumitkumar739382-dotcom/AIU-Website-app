// Shared UI helpers for public page modules (zero innerHTML, zero inline styles, CSP-safe)
import { el, navigate } from '../utils.js';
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
  let cls = 'pill pill-status-open';
  if (low.includes('progress') || low.includes('busy')) cls = 'pill pill-status-progress';
  else if (low.includes('crowd') || low.includes('full')) cls = 'pill pill-status-crowded';
  else if (low.includes('clos')) cls = 'pill pill-status-closed';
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

export function openLightbox({ badge, imgSrc, title, caption, extraNodes = [] }) {
  openModal(
    el(
      'div',
      { className: 'stack-sm' },
      el(
        'div',
        { className: 'row-between' },
        badge ? el('span', { className: 'pill pill-saffron-solid', text: badge }) : el('span'),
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
      el('img', {
        src: imgSrc,
        alt: title || 'Festival image',
        className: 'lightbox-img',
        width: '1200',
        height: '900',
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

export function triggerInstallPrompt(rerender) {
  if (!state.deferredInstallPrompt) return;
  const prompt = state.deferredInstallPrompt;
  prompt.prompt();
  prompt.userChoice
    .catch(() => {})
    .finally(() => {
      state.deferredInstallPrompt = null;
      rerender();
    });
}
