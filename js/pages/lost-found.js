// Lost & Found page renderer (public sees Lost only, masked phones, no names)
import { clear, el, getDriveThumbnailUrl, maskPhone, navigate } from '../utils.js';
import { icon } from '../icons.js';
import { fetchDriveImages, getCachedDriveImages, submitLostFound } from '../api.js';
import { driveUrl, RoleGuard, showToast, state, strings } from '../store.js';
import { cardKeyActivate, closeModal, openLightbox, openModal, pageTopBar } from './common.js';

const ui = {
  lfItems: null,
  lfLoading: false,
  lfError: '',
};

export function renderLostFound(container, rerender) {
  const s = strings();
  const dUrl = driveUrl();
  const isStaff = state.staff && RoleGuard.canAccessAdmin(state.staff.role, state.staff.disabled);

  const loadLf = () => {
    if (!dUrl) {
      ui.lfItems = [];
      ui.lfLoading = false;
      return;
    }
    ui.lfLoading = true;
    ui.lfError = '';
    fetchDriveImages(dUrl, 'lost_and_found')
      .then((list) => {
        ui.lfItems = list;
        ui.lfLoading = false;
        if (window.location.pathname.startsWith('/lost-found')) rerender();
      })
      .catch(() => {
        ui.lfError = s.empty_results;
        ui.lfLoading = false;
        if (window.location.pathname.startsWith('/lost-found')) rerender();
      });
  };

  if (ui.lfItems === null) {
    ui.lfItems = getCachedDriveImages('lost_and_found');
    if (dUrl) loadLf();
  }

  const publicItems = (ui.lfItems || []).filter((it) => (it.status || 'Lost').toLowerCase() !== 'found');

  const openReportForm = () => {
    let selectedFile = null;
    const statusSel = el(
      'select',
      { id: 'lf-status', className: 'input-field', required: true },
      el('option', { value: 'Lost', text: 'Lost' }),
      el('option', { value: 'Found', text: 'Found' }),
    );
    const fileInput = el('input', {
      id: 'lf-file',
      type: 'file',
      accept: 'image/*',
      className: 'input-field',
      required: true,
      onChange: (e) => {
        selectedFile = e.target.files?.[0] || null;
      },
    });
    const descInput = el('textarea', {
      id: 'lf-desc',
      className: 'input-field',
      rows: '3',
      maxLength: '300',
      placeholder: 'Describe the item, colour, and where it was lost or found.',
      required: true,
    });
    const nameInput = el('input', {
      id: 'lf-name',
      type: 'text',
      className: 'input-field',
      maxLength: '60',
      placeholder: 'Your full name',
      required: true,
    });
    const phoneInput = el('input', {
      id: 'lf-phone',
      type: 'tel',
      className: 'input-field',
      maxLength: '20',
      placeholder: '+91 98765 43210',
      required: true,
    });
    const errEl = el('div', { id: 'lf-form-error', className: 'field-error hidden', role: 'alert' });
    const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary', text: 'Submit Report' });

    const form = el(
      'form',
      {
        className: 'stack-sm',
        onSubmit: async (e) => {
          e.preventDefault();
          errEl.classList.add('hidden');
          fileInput.removeAttribute('aria-invalid');
          if (!selectedFile) {
            errEl.textContent = 'Please select an image.';
            errEl.classList.remove('hidden');
            fileInput.setAttribute('aria-invalid', 'true');
            fileInput.setAttribute('aria-describedby', 'lf-form-error');
            return;
          }
          submitBtn.disabled = true;
          submitBtn.setAttribute('aria-busy', 'true');
          submitBtn.classList.add('btn-loading');
          submitBtn.textContent = 'Uploading…';
          try {
            await submitLostFound(dUrl, selectedFile, {
              status: statusSel.value,
              description: descInput.value,
              contactName: nameInput.value,
              contactPhone: phoneInput.value,
            });
            closeModal();
            showToast(s.lost_found_submitted, 'success');
          } catch (err) {
            errEl.textContent = err?.message || 'Upload failed.';
            errEl.classList.remove('hidden');
            submitBtn.disabled = false;
            submitBtn.removeAttribute('aria-busy');
            submitBtn.classList.remove('btn-loading');
            submitBtn.textContent = 'Submit Report';
          }
        },
      },
      el('h2', { className: 'card-heading', text: 'Report Lost & Found Item' }),
      el('p', { className: 'text-sm muted-text m-0', text: s.lost_found_submitted }),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-status', className: 'field-label', text: 'Status *' }), statusSel),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-file', className: 'field-label', text: 'Photo (JPEG, PNG, or WebP) *' }), fileInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-desc', className: 'field-label', text: 'Description (max 300 chars) *' }), descInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-name', className: 'field-label', text: 'Contact Name (private to organisers, max 60) *' }), nameInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-phone', className: 'field-label', text: 'Contact Phone (masked publicly, max 20) *' }), phoneInput),
      errEl,
      el(
        'div',
        { className: 'row-between' },
        el('button', { type: 'button', className: 'btn btn-outline', onClick: () => closeModal() }, s.cancel_button),
        submitBtn,
      ),
    );
    openModal(form, false, 'Report Lost & Found Item');
  };

  const root = el(
    'div',
    { className: 'stack-md' },
    el(
      'div',
      { className: 'row-between-wrap' },
      pageTopBar(s.lost_found_title, false),
      el(
        'div',
        { className: 'row-wrap' },
        dUrl
          ? el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: loadLf }, icon('refresh', 15), s.refresh_button)
          : null,
        dUrl
          ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: openReportForm }, icon('upload', 15), 'Report Item')
          : null,
        isStaff
          ? el('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => navigate('/admin') }, icon('shield', 15), 'Moderate')
          : null,
      ),
    ),
    !dUrl
      ? el('div', { className: 'fest-card fest-card-pad empty-state', text: s.lost_found_unconfigured })
      : ui.lfLoading && publicItems.length === 0
        ? el('div', { className: 'fest-card fest-card-pad empty-state', text: s.loading_data })
        : publicItems.length === 0
          ? el(
              'div',
              { className: 'fest-card fest-card-pad empty-state stack-xs' },
              icon('package', 28, 'text-primary'),
              el('p', { className: 'm-0 muted-text', text: s.lost_found_empty }),
            )
          : el(
              'div',
              { className: 'gallery-grid' },
              ...publicItems.map((it) => {
                const phoneDisplay = it.contactPhone
                  ? (it.contactPhone.includes('*') ? it.contactPhone : maskPhone(it.contactPhone))
                  : '';
                const show = () =>
                  openLightbox({
                    badge: 'Lost',
                    imgSrc: it.imageUrl,
                    title: it.description || it.caption || 'Lost item',
                    caption: phoneDisplay ? `Contact: ${phoneDisplay}` : '',
                  });
                return el(
                  'article',
                  {
                    className: 'fest-card fest-card-clickable gallery-card',
                    role: 'button',
                    tabIndex: 0,
                    onClick: show,
                    onKeydown: cardKeyActivate(show),
                  },
                  el(
                    'div',
                    { className: 'gallery-card-media' },
                    el('img', {
                      src: getDriveThumbnailUrl(it.imageUrl, 800),
                      alt: it.description || it.name || 'Lost item',
                      width: '800',
                      height: '600',
                      loading: 'lazy',
                    }),
                    el('span', { className: 'pill pill-alert gallery-day-badge', text: 'Lost' }),
                  ),
                  el(
                    'div',
                    { className: 'fest-card-pad stack-xs' },
                    el('div', { className: 'font-bold', text: it.description || it.caption || it.name || 'Lost item' }),
                    phoneDisplay
                      ? el('div', { className: 'row-center text-sm muted-text' }, icon('phone', 14), phoneDisplay)
                      : null,
                  ),
                );
              }),
            ),
  );
  clear(container);
  container.appendChild(root);
}
