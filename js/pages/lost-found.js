// Lost & Found page renderer — Supabase Edge Function + Cloudflare Turnstile
// Public sees open Lost items immediately WITHOUT name or phone.
// Found items and reporter contact details are strictly visible only to volunteer, organiser, and super_admin.
import { clear, el, navigate } from '../utils.js';
import { icon } from '../icons.js';
import { TURNSTILE_SITE_KEY } from '../config.js';
import {
  fetchPublicLostItems,
  getLostFoundEndpoint,
  isTurnstileConfigured,
  submitLostFoundReport,
} from '../api.js';
import { RoleGuard, showToast, state, strings } from '../store.js';
import { cardKeyActivate, closeModal, createResilientImg, openLightbox, openModal, pageBanner } from './common.js';

const ui = {
  lfItems: null,
  lfLoading: false,
  lfError: '',
};

let turnstileLoadPromise = null;

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.turnstile && typeof window.turnstile.render === 'function') {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileLoadPromise) return turnstileLoadPromise;
  turnstileLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-turnstile="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile));
      existing.addEventListener('error', () => {
        turnstileLoadPromise = null;
        reject(new Error('Turnstile failed to load'));
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.turnstile = '1';
    script.onload = () => {
      if (window.turnstile && typeof window.turnstile.render === 'function') {
        resolve(window.turnstile);
      } else {
        turnstileLoadPromise = null;
        reject(new Error('Turnstile unavailable'));
      }
    };
    script.onerror = () => {
      turnstileLoadPromise = null;
      reject(new Error('Turnstile failed to load'));
    };
    document.head.appendChild(script);
  });
  return turnstileLoadPromise;
}

function formatIsoDate(val) {
  const clean = String(val || '').trim();
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return clean;
  return `${Number(m[3])}-${m[2]}-${m[1]}`;
}

export function renderLostFound(container, rerender) {
  const s = strings();
  const endpoint = getLostFoundEndpoint();
  const canViewStaffLf = state.staff && RoleGuard.canViewLostFound(state.staff.role, state.staff.disabled);

  const loadLf = () => {
    if (!endpoint) {
      ui.lfItems = [];
      ui.lfLoading = false;
      ui.lfError = '';
      return;
    }
    ui.lfLoading = true;
    ui.lfError = '';
    fetchPublicLostItems()
      .then((list) => {
        ui.lfItems = list.filter((it) => it.kind !== 'found' && it.status !== 'hidden' && it.status !== 'returned');
        ui.lfLoading = false;
        ui.lfError = '';
        if (window.location.pathname.startsWith('/lost-found')) rerender();
      })
      .catch(() => {
        ui.lfError = s.lf_load_error;
        ui.lfLoading = false;
        if (window.location.pathname.startsWith('/lost-found')) rerender();
      });
  };

  if (ui.lfItems === null && !ui.lfLoading) {
    if (endpoint) loadLf();
    else ui.lfItems = [];
  }

  const publicItems = ui.lfItems || [];

  const openReportForm = () => {
    let selectedKind = 'lost';
    let selectedFile = null;
    let turnstileToken = '';
    let turnstileWidgetId = null;

    const errEl = el('div', { id: 'lf-form-error', className: 'field-error hidden', role: 'alert' });
    const privacyNote = el('p', { className: 'text-sm muted-text m-0', text: s.lf_lost_privacy_note });

    const itemInput = el('input', {
      id: 'lf-item',
      type: 'text',
      className: 'input-field',
      maxLength: '120',
      placeholder: s.lf_item_placeholder,
      required: true,
    });
    const placeInput = el('input', {
      id: 'lf-place',
      type: 'text',
      className: 'input-field',
      maxLength: '160',
      placeholder: s.lf_place_placeholder,
      required: true,
    });
    const dateInput = el('input', {
      id: 'lf-date',
      type: 'date',
      className: 'input-field',
      required: true,
    });
    const descInput = el('textarea', {
      id: 'lf-desc',
      className: 'input-field',
      rows: '3',
      maxLength: '500',
      placeholder: s.lf_desc_placeholder,
      required: true,
    });
    const nameInput = el('input', {
      id: 'lf-name',
      type: 'text',
      className: 'input-field',
      maxLength: '80',
      placeholder: s.lf_name_placeholder,
      required: true,
    });
    const phoneInput = el('input', {
      id: 'lf-phone',
      type: 'tel',
      className: 'input-field',
      maxLength: '24',
      placeholder: s.lf_phone_placeholder,
      required: true,
    });
    const photoLabel = el('label', { htmlFor: 'lf-file', className: 'field-label', text: s.lf_photo_optional_label });
    const fileInput = el('input', {
      id: 'lf-file',
      type: 'file',
      accept: 'image/jpeg,image/png,image/webp',
      className: 'input-field',
      onChange: (e) => {
        const file = e.target.files?.[0] || null;
        selectedFile = null;
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (file && (!file.type || !allowed.includes(file.type.toLowerCase()))) {
          showFieldError(s.lf_select_image_error, fileInput);
          e.target.value = '';
          return;
        }
        errEl.classList.add('hidden');
        fileInput.removeAttribute('aria-invalid');
        selectedFile = file;
      },
    });

    const itemGroup = el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-item', className: 'field-label', text: s.lf_item_label }), itemInput);
    const dateGroup = el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-date', className: 'field-label', text: s.lf_date_label }), dateInput);
    const nameGroup = el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-name', className: 'field-label', text: s.lf_name_label }), nameInput);
    const phoneGroup = el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-phone', className: 'field-label', text: s.lf_phone_label }), phoneInput);
    const placeGroup = el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-place', className: 'field-label', text: s.lf_place_label }), placeInput);
    const descGroup = el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-desc', className: 'field-label', text: s.lf_desc_label }), descInput);
    const photoGroup = el('div', { className: 'field-group' }, photoLabel, fileInput);

    const turnstileMount = el('div', { id: 'lf-turnstile-widget' });
    const turnstileStatus = el('p', { className: 'text-sm muted-text m-0 hidden', text: '' });
    const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary', text: s.lf_submit_btn });

    const lostBtn = el('button', {
      type: 'button',
      className: 'chip active',
      'aria-pressed': 'true',
      onClick: () => syncKind('lost'),
    }, s.lf_type_lost);
    const foundBtn = el('button', {
      type: 'button',
      className: 'chip',
      'aria-pressed': 'false',
      onClick: () => syncKind('found'),
    }, s.lf_type_found);

    const allInputs = [itemInput, placeInput, dateInput, descInput, nameInput, phoneInput, fileInput];
    const showFieldError = (msg, target) => {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
      allInputs.forEach((f) => {
        f.removeAttribute('aria-invalid');
        f.removeAttribute('aria-describedby');
      });
      if (target) {
        target.setAttribute('aria-invalid', 'true');
        target.setAttribute('aria-describedby', 'lf-form-error');
        target.focus();
      }
    };

    const syncKind = (kind) => {
      selectedKind = kind === 'found' ? 'found' : 'lost';
      const isLost = selectedKind === 'lost';
      lostBtn.className = isLost ? 'chip active' : 'chip';
      lostBtn.setAttribute('aria-pressed', isLost ? 'true' : 'false');
      foundBtn.className = isLost ? 'chip' : 'chip active';
      foundBtn.setAttribute('aria-pressed', isLost ? 'false' : 'true');

      privacyNote.textContent = isLost ? s.lf_lost_privacy_note : s.lf_found_privacy_note;
      itemGroup.classList.toggle('hidden', !isLost);
      dateGroup.classList.toggle('hidden', !isLost);
      nameGroup.classList.toggle('hidden', !isLost);
      phoneGroup.classList.toggle('hidden', !isLost);

      itemInput.required = isLost;
      dateInput.required = isLost;
      nameInput.required = isLost;
      phoneInput.required = isLost;
      fileInput.required = !isLost;
      photoLabel.textContent = isLost ? s.lf_photo_optional_label : s.lf_photo_label;
      errEl.classList.add('hidden');
    };

    const form = el(
      'form',
      {
        className: 'stack-sm',
        noValidate: true,
        onSubmit: async (e) => {
          e.preventDefault();
          errEl.classList.add('hidden');
          const isLost = selectedKind === 'lost';
          const item = itemInput.value.trim();
          const place = placeInput.value.trim();
          const itemDate = dateInput.value.trim();
          const desc = descInput.value.trim();
          const name = nameInput.value.trim();
          const phone = phoneInput.value.trim();

          if (isLost) {
            if (!item || item.length > 120) {
              showFieldError(s.lf_item_required_error, itemInput);
              return;
            }
          }
          if (!place || place.length > 160) {
            showFieldError(s.lf_place_required_error, placeInput);
            return;
          }
          if (isLost && !itemDate) {
            showFieldError(s.lf_date_required_error, dateInput);
            return;
          }
          if (!desc || desc.length > 500) {
            showFieldError(s.lf_desc_required_error, descInput);
            return;
          }
          if (isLost) {
            if (!name || name.length > 80) {
              showFieldError(s.lf_name_required_error, nameInput);
              return;
            }
            if (!phone || phone.length < 6 || phone.length > 24 || !/^[0-9 +\-()]+$/.test(phone)) {
              showFieldError(s.lf_phone_required_error, phoneInput);
              return;
            }
          }
          if (!isLost && !selectedFile) {
            showFieldError(s.lf_photo_required_error, fileInput);
            return;
          }
          if (selectedFile && !['image/jpeg', 'image/png', 'image/webp'].includes(selectedFile.type.toLowerCase())) {
            showFieldError(s.lf_select_image_error, fileInput);
            return;
          }
          if (!isTurnstileConfigured()) {
            showFieldError(s.lf_turnstile_unconfigured, null);
            return;
          }
          if (!turnstileToken) {
            showFieldError(s.lf_turnstile_required, null);
            return;
          }

          submitBtn.disabled = true;
          submitBtn.setAttribute('aria-busy', 'true');
          submitBtn.classList.add('btn-loading');
          submitBtn.textContent = s.lf_uploading_btn;
          try {
            await submitLostFoundReport(
              {
                kind: selectedKind,
                item: isLost ? item : '',
                place,
                itemDate: isLost ? itemDate : '',
                description: desc,
                reporterName: isLost ? name : '',
                reporterPhone: isLost ? phone : '',
              },
              selectedFile,
              turnstileToken,
            );
            closeModal();
            showToast(isLost ? s.lost_found_submitted_lost : s.lost_found_submitted_found, 'success');
            if (isLost) {
              loadLf();
              rerender();
            }
          } catch (err) {
            showFieldError(err?.message || s.lf_upload_failed, null);
            turnstileToken = '';
            if (turnstileWidgetId !== null && window.turnstile && typeof window.turnstile.reset === 'function') {
              window.turnstile.reset(turnstileWidgetId);
            }
            submitBtn.disabled = false;
            submitBtn.removeAttribute('aria-busy');
            submitBtn.classList.remove('btn-loading');
            submitBtn.textContent = s.lf_submit_btn;
          }
        },
      },
      el('h2', { className: 'card-heading', text: s.lf_form_title }),
      el(
        'div',
        { className: 'field-group' },
        el('div', { className: 'field-label', text: s.lf_type_label }),
        el('div', { className: 'chip-row', role: 'group', 'aria-label': s.lf_type_label }, lostBtn, foundBtn),
      ),
      privacyNote,
      itemGroup,
      placeGroup,
      dateGroup,
      descGroup,
      nameGroup,
      phoneGroup,
      photoGroup,
      turnstileMount,
      turnstileStatus,
      errEl,
      el(
        'div',
        { className: 'confirm-actions' },
        el('button', { type: 'button', className: 'btn btn-outline', onClick: () => closeModal() }, s.cancel_button),
        submitBtn,
      ),
    );

    syncKind('lost');
    openModal(form, false, s.lf_form_title);

    if (!isTurnstileConfigured()) {
      turnstileStatus.textContent = s.lf_turnstile_unconfigured;
      turnstileStatus.classList.remove('hidden');
      submitBtn.disabled = true;
    } else {
      loadTurnstileScript()
        .then((turnstile) => {
          if (!turnstileMount.isConnected) return;
          turnstileWidgetId = turnstile.render(turnstileMount, {
            sitekey: TURNSTILE_SITE_KEY,
            callback: (tok) => {
              turnstileToken = String(tok || '');
              errEl.classList.add('hidden');
            },
            'expired-callback': () => {
              turnstileToken = '';
            },
            'error-callback': () => {
              turnstileToken = '';
              turnstileStatus.textContent = s.lf_turnstile_error;
              turnstileStatus.classList.remove('hidden');
            },
          });
        })
        .catch(() => {
          turnstileStatus.textContent = s.lf_turnstile_error;
          turnstileStatus.classList.remove('hidden');
        });
    }
  };

  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.lost_found_title,
      subtitle: s.lost_found_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_theatre_literary_arts.webp',
      tone: 'maroon',
      actions: el(
        'div',
        { className: 'row-wrap' },
        endpoint
          ? el(
              'button',
              {
                type: 'button',
                className: ui.lfLoading ? 'btn page-banner-btn btn-sm btn-loading' : 'btn page-banner-btn btn-sm',
                disabled: ui.lfLoading,
                'aria-busy': ui.lfLoading ? 'true' : false,
                onClick: () => {
                  loadLf();
                  rerender();
                },
              },
              !ui.lfLoading ? icon('refresh', 15) : null,
              s.refresh_button,
            )
          : null,
        endpoint
          ? el('button', { type: 'button', className: 'btn page-banner-btn-accent btn-sm', onClick: openReportForm }, icon('upload', 15), s.lf_report_btn)
          : null,
        canViewStaffLf
          ? el('button', { type: 'button', className: 'btn page-banner-btn btn-sm', onClick: () => navigate('/admin') }, icon('shield', 15), s.lf_moderate_btn)
          : null,
      ),
    }),
    !endpoint
      ? el(
          'div',
          { className: 'empty-state-flat stack-xs' },
          el('p', { className: 'm-0 font-semibold', text: s.lost_found_unconfigured }),
          canViewStaffLf ? el('p', { className: 'm-0 text-sm muted-text prose-measure', text: s.lf_unconfigured_hint }) : null,
        )
      : ui.lfError
        ? el(
            'div',
            { className: 'inline-alert row-between-wrap', role: 'alert' },
            el('span', { className: 'text-sm flex-1', text: ui.lfError }),
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-outline btn-sm',
                onClick: () => {
                  loadLf();
                  rerender();
                },
              },
              s.retry_button,
            ),
          )
        : null,
    endpoint && ui.lfLoading && publicItems.length === 0
      ? el('div', { className: 'empty-state-flat text-sm muted-text', 'aria-live': 'polite', text: s.loading_data })
      : endpoint && !ui.lfError && publicItems.length === 0
        ? el(
            'div',
            { className: 'empty-state-flat' },
            el('p', { className: 'm-0 muted-text', text: s.lost_found_empty }),
          )
        : publicItems.length > 0
          ? el(
              'div',
              { className: 'gallery-grid' },
              ...publicItems.map((it) => {
                const title = it.item || it.description || 'Lost item';
                const dateLabel = formatIsoDate(it.itemDate);
                const metaParts = [s.lf_status_lost];
                if (dateLabel) metaParts.push(dateLabel);
                const show = () =>
                  openLightbox({
                    badge: metaParts.join(' · '),
                    imgSrc: it.photoUrl || '',
                    title,
                    caption: [it.description, it.place ? `${s.lf_place_prefix} ${it.place}` : '', s.lf_public_contact_hint]
                      .filter(Boolean)
                      .join(' — '),
                  });
                return el(
                  'article',
                  {
                    className: 'gallery-item stack-xs',
                    role: 'button',
                    tabIndex: 0,
                    onClick: show,
                    onKeydown: cardKeyActivate(show),
                  },
                  it.photoUrl
                    ? el(
                        'div',
                        { className: 'gallery-card-media' },
                        createResilientImg({
                          src: it.photoUrl,
                          alt: title,
                          width: '800',
                          height: '600',
                          loading: 'lazy',
                        }),
                      )
                    : null,
                  el('div', { className: 'meta-line text-danger font-bold', text: metaParts.join(' · ') }),
                  el('h2', { className: 'card-heading', text: title }),
                  it.description ? el('p', { className: 'm-0 text-sm muted-text', text: it.description }) : null,
                  it.place ? el('div', { className: 'text-sm muted-text', text: `${s.lf_place_prefix} ${it.place}` }) : null,
                );
              }),
            )
          : null,
  );
  clear(container);
  container.appendChild(root);
}
