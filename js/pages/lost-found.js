// Lost & Found page renderer (public sees Lost only, masked phones, no names)
import { clear, el, getDriveThumbnailUrl, maskPhone, navigate } from '../utils.js';
import { icon } from '../icons.js';
import { fetchDriveImages, getCachedDriveImages, submitLostFound } from '../api.js';
import { driveUrl, RoleGuard, showToast, state, strings } from '../store.js';
import { cardKeyActivate, closeModal, createResilientImg, openLightbox, openModal, pageTopBar } from './common.js';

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
      ui.lfError = '';
      return;
    }
    ui.lfLoading = true;
    ui.lfError = '';
    fetchDriveImages(dUrl, 'lost_and_found')
      .then((list) => {
        ui.lfItems = list;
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
      el('option', { value: 'Lost', text: s.lf_status_lost }),
      el('option', { value: 'Found', text: s.lf_status_found }),
    );
    const errEl = el('div', { id: 'lf-form-error', className: 'field-error hidden', role: 'alert' });
    const showFieldError = (msg, target) => {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
      [fileInput, descInput, nameInput, phoneInput].forEach((f) => {
        f.removeAttribute('aria-invalid');
        f.removeAttribute('aria-describedby');
      });
      if (target) {
        target.setAttribute('aria-invalid', 'true');
        target.setAttribute('aria-describedby', 'lf-form-error');
        target.focus();
      }
    };

    const fileInput = el('input', {
      id: 'lf-file',
      type: 'file',
      accept: 'image/jpeg,image/png,image/webp,image/*',
      className: 'input-field',
      required: true,
      onChange: (e) => {
        const file = e.target.files?.[0] || null;
        selectedFile = null;
        if (file && (!file.type || !file.type.startsWith('image/'))) {
          showFieldError(s.lf_select_image_error, fileInput);
          e.target.value = '';
          return;
        }
        errEl.classList.add('hidden');
        fileInput.removeAttribute('aria-invalid');
        selectedFile = file;
      },
    });
    const descInput = el('textarea', {
      id: 'lf-desc',
      className: 'input-field',
      rows: '3',
      maxLength: '300',
      placeholder: s.lf_desc_placeholder,
      required: true,
    });
    const nameInput = el('input', {
      id: 'lf-name',
      type: 'text',
      className: 'input-field',
      maxLength: '60',
      placeholder: s.lf_name_placeholder,
      required: true,
    });
    const phoneInput = el('input', {
      id: 'lf-phone',
      type: 'tel',
      className: 'input-field',
      maxLength: '20',
      placeholder: s.lf_phone_placeholder,
      required: true,
    });
    const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary', text: s.lf_submit_btn });

    const form = el(
      'form',
      {
        className: 'stack-sm',
        noValidate: true,
        onSubmit: async (e) => {
          e.preventDefault();
          errEl.classList.add('hidden');
          if (!selectedFile || !selectedFile.type?.startsWith('image/')) {
            showFieldError(s.lf_select_image_error, fileInput);
            return;
          }
          const desc = descInput.value.trim();
          const name = nameInput.value.trim();
          const phone = phoneInput.value.trim();
          if (!desc || desc.length > 300) {
            showFieldError('Description is required (max 300 characters).', descInput);
            return;
          }
          if (!name || name.length > 60) {
            showFieldError('Contact name is required (max 60 characters).', nameInput);
            return;
          }
          if (!phone || phone.length > 20 || !/^[0-9 +\-()]+$/.test(phone)) {
            showFieldError('Enter a valid phone number (max 20 characters).', phoneInput);
            return;
          }
          submitBtn.disabled = true;
          submitBtn.setAttribute('aria-busy', 'true');
          submitBtn.classList.add('btn-loading');
          submitBtn.textContent = s.lf_uploading_btn;
          try {
            await submitLostFound(dUrl, selectedFile, {
              status: statusSel.value,
              description: desc,
              contactName: name,
              contactPhone: phone,
            });
            closeModal();
            showToast(s.lost_found_submitted, 'success');
          } catch (err) {
            showFieldError(err?.message || s.lf_upload_failed, null);
            submitBtn.disabled = false;
            submitBtn.removeAttribute('aria-busy');
            submitBtn.classList.remove('btn-loading');
            submitBtn.textContent = s.lf_submit_btn;
          }
        },
      },
      el('h2', { className: 'card-heading', text: s.lf_form_title }),
      el('p', { className: 'text-sm muted-text m-0', text: s.lost_found_submitted }),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-status', className: 'field-label', text: s.lf_status_label }), statusSel),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-file', className: 'field-label', text: s.lf_photo_label }), fileInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-desc', className: 'field-label', text: s.lf_desc_label }), descInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-name', className: 'field-label', text: s.lf_name_label }), nameInput),
      el('div', { className: 'field-group' }, el('label', { htmlFor: 'lf-phone', className: 'field-label', text: s.lf_phone_label }), phoneInput),
      errEl,
      el(
        'div',
        { className: 'confirm-actions' },
        el('button', { type: 'button', className: 'btn btn-outline', onClick: () => closeModal() }, s.cancel_button),
        submitBtn,
      ),
    );
    openModal(form, false, s.lf_form_title);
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
          ? el(
              'button',
              {
                type: 'button',
                className: ui.lfLoading ? 'btn btn-outline btn-sm btn-loading' : 'btn btn-outline btn-sm',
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
        dUrl
          ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: openReportForm }, icon('upload', 15), s.lf_report_btn)
          : null,
        isStaff
          ? el('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => navigate('/admin') }, icon('shield', 15), s.lf_moderate_btn)
          : null,
      ),
    ),
    !dUrl
      ? el(
          'div',
          { className: 'empty-state-flat stack-xs' },
          el('p', { className: 'm-0 font-semibold', text: s.lost_found_unconfigured }),
          isStaff ? el('p', { className: 'm-0 text-sm muted-text prose-measure', text: s.lf_unconfigured_hint }) : null,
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
    dUrl && ui.lfLoading && publicItems.length === 0
      ? el('div', { className: 'empty-state-flat text-sm muted-text', 'aria-live': 'polite', text: s.loading_data })
      : dUrl && !ui.lfError && publicItems.length === 0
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
                const phoneDisplay = it.contactPhone
                  ? (it.contactPhone.includes('*') ? it.contactPhone : maskPhone(it.contactPhone))
                  : '';
                const show = () =>
                  openLightbox({
                    badge: s.lf_status_lost,
                    imgSrc: it.imageUrl,
                    title: it.description || it.caption || 'Lost item',
                    caption: phoneDisplay ? `${s.lf_contact_prefix} ${phoneDisplay}` : '',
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
                  el(
                    'div',
                    { className: 'gallery-card-media' },
                    createResilientImg({
                      src: getDriveThumbnailUrl(it.imageUrl, 800),
                      alt: it.description || it.name || 'Lost item',
                      width: '800',
                      height: '600',
                      loading: 'lazy',
                    }),
                  ),
                  el('div', { className: 'meta-line text-danger font-bold', text: s.lf_status_lost }),
                  el('h2', { className: 'card-heading', text: it.description || it.caption || it.name || 'Lost item' }),
                  phoneDisplay
                    ? el('div', { className: 'row-center text-sm muted-text' }, icon('phone', 14), phoneDisplay)
                    : null,
                );
              }),
            )
          : null,
  );
  clear(container);
  container.appendChild(root);
}
