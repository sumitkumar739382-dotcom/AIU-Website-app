// Role-gated Staff Admin Console (/admin) — pure fetch Supabase + Apps Script
// Zero innerHTML, zero inline styles, CSP-safe
import {
  approveDriveItem,
  changeOwnPassword,
  createStaffAccount,
  deleteContact,
  deleteDriveItem,
  deleteGalleryRow,
  deleteNotice,
  deleteStaffAccount,
  insertGalleryRow,
  isSupabaseConfigured,
  listAdminDrive,
  listAuditLogs,
  listStaffAccounts,
  resetStaffPassword,
  signInStaff,
  signOutStaffRemote,
  translateSupabaseError,
  updateEvent,
  updateStaffAccount,
  updateVenue,
  uploadGallery,
  upsertAppConfig,
  upsertContact,
  upsertNotice,
} from './api.js';
import {
  clear,
  DAY_DATES,
  el,
  EVENT_CATEGORIES,
  formatDisplayDate,
  getDriveThumbnailUrl,
  isStrongStaffPassword,
  navigate,
  safeTelHref,
} from './utils.js';
import { formatCategory } from './i18n.js';
import { icon } from './icons.js';
import {
  clearStaff,
  driveUrl,
  getLockoutState,
  recordFailedLogin,
  refreshData,
  resetLoginLockout,
  RoleGuard,
  setStaff,
  showToast,
  state,
  strings,
} from './store.js';

const adminUi = {
  tab: 'notices',
  editingNotice: null,
  editingEventId: '',
  editingVenueId: '',
  editingContact: null,
  staffList: null,
  staffLoading: false,
  auditLogs: null,
  auditLoading: false,
  lfAdminItems: null,
  lfAdminLoading: false,
  error: '',
};

function fieldGroup(id, label, control) {
  return el(
    'div',
    { className: 'field-group' },
    el('label', { htmlFor: id, className: 'field-label', text: label }),
    control,
  );
}

function pageHeader(title) {
  return el(
    'div',
    { className: 'page-top-bar' },
    el(
      'button',
      {
        type: 'button',
        className: 'icon-btn',
        'aria-label': strings().back_cd,
        onClick: () => navigate('/help'),
      },
      icon('back', 20),
    ),
    el('h1', { className: 'page-top-title', text: title }),
  );
}

// ---------------------------------------------------------------------------
// Login View
// ---------------------------------------------------------------------------

function renderLogin(container, rerender) {
  const s = strings();
  const configured = isSupabaseConfigured();
  const lockout = getLockoutState();
  const locked = lockout.lockedUntil > Date.now();
  const minsLeft = locked ? Math.ceil((lockout.lockedUntil - Date.now()) / 60000) : 0;

  let showPw = false;
  const idInput = el('input', {
    id: 'staff-userid',
    type: 'text',
    className: 'input-field',
    autocomplete: 'username',
    placeholder: 'e.g. organiser01',
    required: true,
    disabled: !configured || locked,
  });
  const pwInput = el('input', {
    id: 'staff-password',
    type: 'password',
    className: 'input-field',
    autocomplete: 'current-password',
    placeholder: 'Enter password',
    required: true,
    disabled: !configured || locked,
  });
  const toggleBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-outline btn-sm',
      onClick: () => {
        showPw = !showPw;
        pwInput.type = showPw ? 'text' : 'password';
        toggleBtn.textContent = showPw ? 'Hide' : 'Show';
      },
    },
    'Show',
  );
  const errBox = el('div', { id: 'staff-login-error', className: 'field-error hidden', role: 'alert' });
  const submitBtn = el(
    'button',
    {
      type: 'submit',
      className: 'btn btn-primary btn-full',
      disabled: !configured || locked,
    },
    icon('shield', 16),
    s.staff_login_button,
  );

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad-lg auth-card stack-md',
      onSubmit: async (e) => {
        e.preventDefault();
        errBox.classList.add('hidden');
        idInput.removeAttribute('aria-invalid');
        pwInput.removeAttribute('aria-invalid');
        const curLock = getLockoutState();
        if (curLock.lockedUntil > Date.now()) {
          errBox.textContent = 'Too many failed attempts. Please wait before trying again.';
          errBox.classList.remove('hidden');
          return;
        }
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        submitBtn.classList.add('btn-loading');
        try {
          const { staff } = await signInStaff(idInput.value, pwInput.value);
          resetLoginLockout();
          adminUi.staffList = null;
          adminUi.auditLogs = null;
          adminUi.lfAdminItems = null;
          setStaff(staff);
          showToast(`Signed in as ${staff.displayName}`, 'success');
          rerender();
        } catch (err) {
          const next = recordFailedLogin();
          const msg =
            next.lockedUntil > Date.now()
              ? 'Account sign-in temporarily locked for 15 minutes after repeated failed attempts.'
              : translateSupabaseError(err, state.prefs.lang);
          errBox.textContent = msg;
          errBox.classList.remove('hidden');
          idInput.setAttribute('aria-invalid', 'true');
          idInput.setAttribute('aria-describedby', 'staff-login-error');
          pwInput.setAttribute('aria-invalid', 'true');
          pwInput.setAttribute('aria-describedby', 'staff-login-error');
          submitBtn.disabled = next.lockedUntil > Date.now();
          submitBtn.removeAttribute('aria-busy');
          submitBtn.classList.remove('btn-loading');
        }
      },
    },
    el(
      'div',
      { className: 'text-center stack-xs' },
      el('div', { className: 'icon-box-lg' }, icon('shield', 28)),
      el('h2', { className: 'card-heading-display', text: s.staff_login_title }),
      el('p', { className: 'text-sm muted-text m-0', text: s.staff_login_desc }),
    ),
    !configured
      ? el(
          'div',
          { className: 'fest-card fest-card-secondary fest-card-pad text-sm' },
          'Staff sign-in is disabled because this static deployment does not have SUPABASE_URL and SUPABASE_ANON_KEY configured in js/config.js. See DEPLOYMENT.md for static runtime setup.',
        )
      : null,
    locked
      ? el(
          'div',
          { className: 'field-error', role: 'alert' },
          `Too many failed attempts. Try again in about ${minsLeft} minute(s).`,
        )
      : null,
    fieldGroup('staff-userid', s.staff_userid_label, idInput),
    el(
      'div',
      { className: 'field-group' },
      el('label', { htmlFor: 'staff-password', className: 'field-label', text: s.staff_password_label }),
      el('div', { className: 'row-center' }, el('div', { className: 'flex-1' }, pwInput), toggleBtn),
    ),
    errBox,
    submitBtn,
  );

  clear(container);
  container.appendChild(el('div', { className: 'stack-md' }, pageHeader(s.staff_login_title), form));
}

// ---------------------------------------------------------------------------
// Forced Password Change
// ---------------------------------------------------------------------------

function renderForcePasswordChange(container, rerender) {
  const newPw = el('input', {
    id: 'new-own-pw',
    type: 'password',
    className: 'input-field',
    autocomplete: 'new-password',
    required: true,
    minLength: '12',
  });
  const confirmPw = el('input', {
    id: 'confirm-own-pw',
    type: 'password',
    className: 'input-field',
    autocomplete: 'new-password',
    required: true,
    minLength: '12',
  });
  const errBox = el('div', { id: 'force-pw-error', className: 'field-error hidden', role: 'alert' });
  const btn = el('button', { type: 'submit', className: 'btn btn-primary btn-full', text: 'Update Password' });

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad-lg auth-card stack-md',
      onSubmit: async (e) => {
        e.preventDefault();
        errBox.classList.add('hidden');
        newPw.removeAttribute('aria-invalid');
        confirmPw.removeAttribute('aria-invalid');
        if (!isStrongStaffPassword(newPw.value)) {
          errBox.textContent = 'Password must be at least 12 characters with at least one letter and one number.';
          errBox.classList.remove('hidden');
          newPw.setAttribute('aria-invalid', 'true');
          newPw.setAttribute('aria-describedby', 'force-pw-error');
          return;
        }
        if (newPw.value !== confirmPw.value) {
          errBox.textContent = 'Passwords do not match.';
          errBox.classList.remove('hidden');
          confirmPw.setAttribute('aria-invalid', 'true');
          confirmPw.setAttribute('aria-describedby', 'force-pw-error');
          return;
        }
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.classList.add('btn-loading');
        try {
          await changeOwnPassword(newPw.value);
          state.staff.mustChangePassword = false;
          showToast('Password updated.', 'success');
          rerender();
        } catch (err) {
          errBox.textContent = translateSupabaseError(err, state.prefs.lang);
          errBox.classList.remove('hidden');
          btn.disabled = false;
          btn.removeAttribute('aria-busy');
          btn.classList.remove('btn-loading');
        }
      },
    },
    el('h2', { className: 'card-heading-display', text: 'Change Temporary Password' }),
    el('p', { className: 'text-sm muted-text m-0', text: 'For security, please set a new password (12+ characters with at least one letter and one digit).' }),
    fieldGroup('new-own-pw', 'New password', newPw),
    fieldGroup('confirm-own-pw', 'Confirm new password', confirmPw),
    errBox,
    btn,
  );

  clear(container);
  container.appendChild(el('div', { className: 'stack-md' }, pageHeader('Security Update'), form));
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

function renderNoticesTab(host, rerender) {
  const s = strings();
  const editing = adminUi.editingNotice;

  const titleIn = el('input', {
    id: 'adm-notice-title',
    type: 'text',
    className: 'input-field',
    required: true,
    value: editing?.title || '',
  });
  const typeSel = el(
    'select',
    { id: 'adm-notice-type', className: 'input-field' },
    ...['general', 'event', 'alert'].map((t) =>
      el('option', { value: t, selected: (editing?.type || 'general') === t, text: t.toUpperCase() }),
    ),
  );
  const eventSel = el(
    'select',
    { id: 'adm-notice-event', className: 'input-field' },
    el('option', { value: '', text: 'None' }),
    ...state.events.map((ev) =>
      el('option', { value: ev.id, selected: (editing?.eventId || '') === ev.id, text: ev.title }),
    ),
  );
  const bodyIn = el('textarea', {
    id: 'adm-notice-body',
    className: 'input-field',
    rows: '4',
    required: true,
  });
  bodyIn.value = editing?.body || '';
  const pinChk = el('input', { id: 'adm-notice-pin', type: 'checkbox', checked: Boolean(editing?.pinned) });

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      onSubmit: async (e) => {
        e.preventDefault();
        try {
          await upsertNotice({
            id: editing?.id || '',
            title: titleIn.value.trim(),
            body: bodyIn.value.trim(),
            type: typeSel.value,
            eventId: eventSel.value || null,
            pinned: pinChk.checked,
            createdBy: state.staff?.id || null,
          });
          adminUi.editingNotice = null;
          await refreshData();
          showToast(editing ? 'Notice updated' : 'Notice published');
          rerender();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang));
        }
      },
    },
    el('h2', { className: 'section-title', text: editing ? 'Edit Notice' : 'Publish New Notice' }),
    fieldGroup('adm-notice-title', 'Title *', titleIn),
    el('div', { className: 'grid-2' }, fieldGroup('adm-notice-type', 'Type', typeSel), fieldGroup('adm-notice-event', 'Linked Event (optional)', eventSel)),
    fieldGroup('adm-notice-body', 'Message *', bodyIn),
    el('label', { htmlFor: 'adm-notice-pin', className: 'checkbox-row' }, pinChk, 'Pin to top of Notice Board'),
    el(
      'div',
      { className: 'row-wrap' },
      el('button', { type: 'submit', className: 'btn btn-primary' }, icon('check', 16), editing ? 'Update Notice' : 'Publish Notice'),
      editing
        ? el('button', { type: 'button', className: 'btn btn-outline', onClick: () => { adminUi.editingNotice = null; rerender(); } }, s.cancel_button)
        : null,
    ),
  );

  const list = el(
    'div',
    { className: 'stack-sm' },
    ...state.notices.map((n) =>
      el(
        'div',
        { className: 'fest-card fest-card-pad row-between-wrap' },
        el(
          'div',
          { className: 'flex-1 stack-xs' },
          el('div', { className: 'row-wrap' }, n.pinned ? el('span', { className: 'pill pill-saffron-solid', text: s.pinned_badge }) : null, el('span', { className: 'pill pill-neutral', text: n.type })),
          el('div', { className: 'font-bold', text: n.title }),
          el('div', { className: 'text-sm muted-text', text: formatDisplayDate(n.createdAt, s.just_now) }),
        ),
        el(
          'div',
          { className: 'row-wrap' },
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              onClick: async () => {
                try {
                  await upsertNotice({ ...n, pinned: !n.pinned, createdBy: state.staff?.id || null });
                  await refreshData();
                  rerender();
                } catch (err) {
                  showToast(translateSupabaseError(err, state.prefs.lang));
                }
              },
            },
            n.pinned ? 'Unpin' : 'Pin',
          ),
          el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => { adminUi.editingNotice = n; rerender(); } }, icon('edit', 14), 'Edit'),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-danger btn-sm',
              onClick: async () => {
                try {
                  await deleteNotice(n.id);
                  await refreshData();
                  showToast('Notice deleted');
                  rerender();
                } catch (err) {
                  showToast(translateSupabaseError(err, state.prefs.lang));
                }
              },
            },
            icon('trash', 14),
            s.delete_button,
          ),
        ),
      ),
    ),
  );

  host.appendChild(el('div', { className: 'stack-md' }, form, list));
}

function renderEventsTab(host, rerender) {
  const s = strings();
  const selId = adminUi.editingEventId || state.events[0]?.id || '';
  const ev = state.events.find((e) => e.id === selId);

  const picker = el(
    'select',
    {
      id: 'adm-ev-pick',
      className: 'input-field',
      onChange: (e) => {
        adminUi.editingEventId = e.target.value;
        rerender();
      },
    },
    ...state.events.map((item) =>
      el('option', { value: item.id, selected: item.id === selId, text: item.title }),
    ),
  );

  if (!ev) {
    host.appendChild(el('div', { className: 'fest-card fest-card-pad', text: s.empty_results }));
    return;
  }

  const titleIn = el('input', { id: 'adm-ev-title', type: 'text', className: 'input-field', value: ev.title, required: true });
  const hindiIn = el('input', { id: 'adm-ev-hindi', type: 'text', className: 'input-field', value: ev.hindiName || '' });
  const catOptions =
    !ev.category || EVENT_CATEGORIES.includes(ev.category)
      ? EVENT_CATEGORIES
      : [...EVENT_CATEGORIES, ev.category];
  const catIn = el(
    'select',
    { id: 'adm-ev-cat', className: 'input-field', required: true },
    ...catOptions.map((cat) =>
      el('option', {
        value: cat,
        selected: (ev.category || 'Music') === cat,
        text: formatCategory(state.prefs.lang, cat),
      }),
    ),
  );
  const daySel = el(
    'select',
    { id: 'adm-ev-day', className: 'input-field' },
    el('option', { value: '0', selected: !ev.day, text: s.to_be_announced }),
    ...[1, 2, 3, 4, 5].map((d) =>
      el('option', { value: String(d), selected: ev.day === d, text: `Day ${d} (${DAY_DATES[d]})` }),
    ),
  );
  const timeIn = el('input', { id: 'adm-ev-time', type: 'text', className: 'input-field', value: ev.startTime || '', placeholder: 'e.g. 09:30 AM' });
  const venueSel = el(
    'select',
    { id: 'adm-ev-venue', className: 'input-field' },
    el('option', { value: '', text: s.to_be_announced }),
    ...state.venues.map((v) =>
      el('option', { value: v.id, selected: ev.venueId === v.id, text: v.name }),
    ),
  );
  const coordNameIn = el('input', { id: 'adm-ev-cname', type: 'text', className: 'input-field', value: ev.coordinatorName || '' });
  const coordPhoneIn = el('input', { id: 'adm-ev-cphone', type: 'tel', className: 'input-field', value: ev.coordinatorPhone || '' });
  const descIn = el('textarea', { id: 'adm-ev-desc', className: 'input-field', rows: '3' });
  descIn.value = ev.description || '';
  const rulesIn = el('textarea', { id: 'adm-ev-rules', className: 'input-field', rows: '5' });
  rulesIn.value = ev.rules || '';
  const judgingIn = el('textarea', { id: 'adm-ev-judging', className: 'input-field', rows: '4' });
  judgingIn.value = ev.judgingCriteria || '';

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      onSubmit: async (e) => {
        e.preventDefault();
        try {
          await updateEvent(ev.id, {
            title: titleIn.value.trim(),
            hindiName: hindiIn.value.trim(),
            category: catIn.value.trim(),
            day: Number(daySel.value),
            startTime: timeIn.value.trim(),
            venueId: venueSel.value,
            coordinatorName: coordNameIn.value.trim(),
            coordinatorPhone: coordPhoneIn.value.trim(),
            description: descIn.value,
            rules: rulesIn.value,
            judgingCriteria: judgingIn.value,
            maxParticipants: ev.maxParticipants,
            maxAccompanists: ev.maxAccompanists,
            maxTotal: ev.maxTotal,
            minMinutes: ev.minMinutes,
            maxMinutes: ev.maxMinutes,
            setupMinutes: ev.setupMinutes,
            entriesPerUniversity: ev.entriesPerUniversity,
          });
          await refreshData();
          showToast('Event updated');
          rerender();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang));
        }
      },
    },
    fieldGroup('adm-ev-pick', 'Select Event to Edit', picker),
    el('div', { className: 'grid-2' }, fieldGroup('adm-ev-title', 'Title', titleIn), fieldGroup('adm-ev-hindi', 'Hindi Name', hindiIn)),
    el('div', { className: 'grid-2' }, fieldGroup('adm-ev-cat', 'Category', catIn), fieldGroup('adm-ev-day', 'Day', daySel)),
    el('div', { className: 'grid-2' }, fieldGroup('adm-ev-time', 'Start Time', timeIn), fieldGroup('adm-ev-venue', 'Venue', venueSel)),
    el('div', { className: 'grid-2' }, fieldGroup('adm-ev-cname', 'Coordinator Name', coordNameIn), fieldGroup('adm-ev-cphone', 'Coordinator Phone', coordPhoneIn)),
    fieldGroup('adm-ev-desc', 'Description', descIn),
    fieldGroup('adm-ev-rules', 'Rules', rulesIn),
    fieldGroup('adm-ev-judging', 'Judging Criteria', judgingIn),
    el('button', { type: 'submit', className: 'btn btn-primary' }, icon('check', 16), s.save_button),
  );

  host.appendChild(form);
}

function renderVenuesTab(host, rerender) {
  const s = strings();
  const selId = adminUi.editingVenueId || state.venues[0]?.id || '';
  const venue = state.venues.find((v) => v.id === selId);

  const picker = el(
    'select',
    {
      id: 'adm-venue-pick',
      className: 'input-field',
      onChange: (e) => {
        adminUi.editingVenueId = e.target.value;
        rerender();
      },
    },
    ...state.venues.map((v) => el('option', { value: v.id, selected: v.id === selId, text: v.name })),
  );

  if (!venue) return;

  const nameIn = el('input', { id: 'adm-v-name', type: 'text', className: 'input-field', value: venue.name, required: true });
  const capIn = el('input', { id: 'adm-v-cap', type: 'number', className: 'input-field', value: String(venue.capacity || 0) });
  const statusSel = el(
    'select',
    { id: 'adm-v-status', className: 'input-field' },
    ...['Open', 'In Progress', 'Crowded', 'Closed'].map((st) =>
      el('option', { value: st, selected: venue.liveStatus === st, text: st }),
    ),
  );
  const coordIn = el('input', { id: 'adm-v-coord', type: 'text', className: 'input-field', value: venue.coordinatorName || '' });
  const mapsIn = el('input', { id: 'adm-v-maps', type: 'url', className: 'input-field', value: venue.mapsUrl || '' });
  const reachIn = el('input', { id: 'adm-v-reach', type: 'text', className: 'input-field', value: venue.howToReach || '' });
  const descIn = el('textarea', { id: 'adm-v-desc', className: 'input-field', rows: '3' });
  descIn.value = venue.description || '';

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      onSubmit: async (e) => {
        e.preventDefault();
        try {
          await updateVenue(venue.id, {
            name: nameIn.value.trim(),
            capacity: Number(capIn.value || 0),
            liveStatus: statusSel.value,
            coordinatorName: coordIn.value.trim(),
            mapsUrl: mapsIn.value.trim(),
            howToReach: reachIn.value.trim(),
            description: descIn.value,
          });
          await refreshData();
          showToast('Venue updated');
          rerender();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang));
        }
      },
    },
    fieldGroup('adm-venue-pick', 'Select Venue', picker),
    fieldGroup('adm-v-name', 'Name', nameIn),
    el('div', { className: 'grid-2' }, fieldGroup('adm-v-cap', 'Capacity', capIn), fieldGroup('adm-v-status', 'Live Status', statusSel)),
    fieldGroup('adm-v-coord', 'Coordinator Name', coordIn),
    fieldGroup('adm-v-reach', 'How to reach', reachIn),
    fieldGroup('adm-v-maps', 'Google Maps URL (https://)', mapsIn),
    fieldGroup('adm-v-desc', 'Description', descIn),
    el('button', { type: 'submit', className: 'btn btn-primary' }, icon('check', 16), s.save_button),
  );
  host.appendChild(form);
}

function renderContactsTab(host, rerender) {
  const s = strings();
  const editing = adminUi.editingContact;

  const labelIn = el('input', { id: 'adm-c-label', type: 'text', className: 'input-field', value: editing?.label || '', required: true });
  const phoneIn = el('input', { id: 'adm-c-phone', type: 'tel', className: 'input-field', value: editing?.phone || '', required: true });
  const orderIn = el('input', { id: 'adm-c-order', type: 'number', className: 'input-field', value: String(editing?.order ?? 1) });

  const driveUrlIn = el('input', {
    id: 'adm-drive-url',
    type: 'url',
    className: 'input-field',
    placeholder: 'https://script.google.com/macros/s/.../exec',
    value: state.appConfig.drive_upload_url || state.appConfig.drive_gallery_url || '',
  });

  host.appendChild(
    el(
      'div',
      { className: 'stack-md' },
      el(
        'form',
        {
          className: 'fest-card fest-card-pad stack-sm',
          onSubmit: async (e) => {
            e.preventDefault();
            try {
              await upsertContact({
                id: editing?.id || '',
                label: labelIn.value.trim(),
                phone: phoneIn.value.trim(),
                order: Number(orderIn.value || 0),
              });
              adminUi.editingContact = null;
              await refreshData();
              showToast('Contact saved');
              rerender();
            } catch (err) {
              showToast(translateSupabaseError(err, state.prefs.lang));
            }
          },
        },
        el('h2', { className: 'section-title', text: editing ? 'Edit Helpline Contact' : 'Add Helpline Contact' }),
        fieldGroup('adm-c-label', 'Label / Desk Name', labelIn),
        el('div', { className: 'grid-2' }, fieldGroup('adm-c-phone', 'Phone', phoneIn), fieldGroup('adm-c-order', 'Order', orderIn)),
        el('div', { className: 'row-wrap' }, el('button', { type: 'submit', className: 'btn btn-primary' }, s.save_button), editing ? el('button', { type: 'button', className: 'btn btn-outline', onClick: () => { adminUi.editingContact = null; rerender(); } }, s.cancel_button) : null),
      ),
      el(
        'div',
        { className: 'stack-sm' },
        ...state.emergencyContacts.map((c) =>
          el(
            'div',
            { className: 'fest-card fest-card-pad row-between-wrap' },
            el('div', {}, el('div', { className: 'font-bold', text: c.label }), el('div', { className: 'text-sm muted-text', text: c.phone })),
            el(
              'div',
              { className: 'row-wrap' },
              el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => { adminUi.editingContact = c; rerender(); } }, 'Edit'),
              el(
                'button',
                {
                  type: 'button',
                  className: 'btn btn-danger btn-sm',
                  onClick: async () => {
                    try {
                      await deleteContact(c.id);
                      await refreshData();
                      showToast('Contact deleted');
                      rerender();
                    } catch (err) {
                      showToast(translateSupabaseError(err, state.prefs.lang));
                    }
                  },
                },
                s.delete_button,
              ),
            ),
          ),
        ),
      ),
      el(
        'form',
        {
          className: 'fest-card fest-card-secondary fest-card-pad stack-sm',
          onSubmit: async (e) => {
            e.preventDefault();
            try {
              await upsertAppConfig('drive_upload_url', driveUrlIn.value.trim());
              await refreshData();
              showToast('Drive Apps Script URL updated');
              rerender();
            } catch (err) {
              showToast(translateSupabaseError(err, state.prefs.lang));
            }
          },
        },
        el('h2', { className: 'section-title', text: 'Google Apps Script URL (Gallery & Lost & Found)' }),
        fieldGroup('adm-drive-url', 'Web App URL', driveUrlIn),
        el('button', { type: 'submit', className: 'btn btn-outline' }, 'Save URL'),
      ),
    ),
  );
}

function renderGalleryTab(host, rerender) {
  const s = strings();
  const dUrl = driveUrl();
  let file = null;
  const fileIn = el('input', {
    id: 'adm-gal-file',
    type: 'file',
    accept: 'image/*',
    className: 'input-field',
    required: true,
    onChange: (e) => {
      file = e.target.files?.[0] || null;
    },
  });
  const daySel = el(
    'select',
    { id: 'adm-gal-day', className: 'input-field' },
    ...[1, 2, 3, 4, 5].map((d) => el('option', { value: String(d), text: `Day ${d}` })),
  );
  const capIn = el('input', { id: 'adm-gal-cap', type: 'text', className: 'input-field', maxLength: '120', placeholder: 'Short caption (max 120 chars)' });
  const featChk = el('input', { id: 'adm-gal-feat', type: 'checkbox' });
  const btn = el('button', { type: 'submit', className: 'btn btn-primary', disabled: !dUrl }, icon('upload', 16), 'Upload to Google Drive');

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      onSubmit: async (e) => {
        e.preventDefault();
        if (!file) return;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.classList.add('btn-loading');
        btn.textContent = 'Uploading…';
        try {
          const uploaded = await uploadGallery(dUrl, file, {
            day: Number(daySel.value),
            caption: capIn.value.trim(),
            featured: featChk.checked,
          });
          await insertGalleryRow({
            title: uploaded.caption || uploaded.name || 'Festival Photo',
            caption: uploaded.caption || '',
            day: uploaded.day || Number(daySel.value),
            imageUrl: uploaded.imageUrl,
            featured: featChk.checked,
          }).catch(() => {});
          await refreshData();
          showToast('Uploaded to Google Drive', 'success');
          rerender();
        } catch (err) {
          showToast(err?.message || 'Upload failed.', 'error');
          btn.disabled = false;
          btn.removeAttribute('aria-busy');
          btn.classList.remove('btn-loading');
          btn.textContent = 'Upload to Google Drive';
        }
      },
    },
    el('h2', { className: 'section-title', text: 'Upload Gallery Photo' }),
    !dUrl ? el('div', { className: 'text-sm text-danger', text: 'Configure DRIVE_UPLOAD_URL in js/config.js (or Contacts tab) first.' }) : null,
    fieldGroup('adm-gal-file', 'Image (JPEG, PNG, WebP)', fileIn),
    el('div', { className: 'grid-2' }, fieldGroup('adm-gal-day', 'Festival Day', daySel), fieldGroup('adm-gal-cap', 'Caption', capIn)),
    el('label', { htmlFor: 'adm-gal-feat', className: 'checkbox-row' }, featChk, 'Mark as featured'),
    btn,
  );

  const list = el(
    'div',
    { className: 'gallery-grid' },
    ...state.gallery.map((g) =>
      el(
        'div',
        { className: 'fest-card fest-card-pad stack-xs' },
        el('div', { className: 'font-bold', text: g.title }),
        el('div', { className: 'text-sm muted-text', text: `Day ${g.day} • ${g.caption}` }),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-danger btn-sm',
            onClick: async () => {
              try {
                await deleteGalleryRow(g.id);
                await refreshData();
                showToast('Removed from gallery');
                rerender();
              } catch (err) {
                showToast(translateSupabaseError(err, state.prefs.lang));
              }
            },
          },
          icon('trash', 14),
          s.delete_button,
        ),
      ),
    ),
  );

  host.appendChild(el('div', { className: 'stack-md' }, form, list));
}

function renderLostFoundModerationTab(host, rerender) {
  const s = strings();
  const dUrl = driveUrl();
  if (!dUrl) {
    host.appendChild(el('div', { className: 'fest-card fest-card-pad empty-state', text: 'Configure DRIVE_UPLOAD_URL to moderate Lost & Found reports.' }));
    return;
  }

  const loadAdminItems = () => {
    adminUi.lfAdminLoading = true;
    listAdminDrive(dUrl, 'lost_and_found')
      .then((list) => {
        adminUi.lfAdminItems = list;
        adminUi.lfAdminLoading = false;
        rerender();
      })
      .catch((err) => {
        adminUi.lfAdminItems = [];
        adminUi.lfAdminLoading = false;
        showToast(err?.message || 'Could not load moderation queue.');
        rerender();
      });
  };

  if (adminUi.lfAdminItems === null && !adminUi.lfAdminLoading) {
    loadAdminItems();
  }

  const items = adminUi.lfAdminItems || [];
  const pending = items.filter((it) => it.approved !== true);
  const approved = items.filter((it) => it.approved === true);

  const buildCard = (it, isPending) =>
    el(
      'article',
      { className: 'fest-card gallery-card' },
      el(
        'div',
        { className: 'gallery-card-media' },
        el('img', {
          src: getDriveThumbnailUrl(it.imageUrl, 800),
          alt: it.description || 'Item',
          width: '800',
          height: '600',
          loading: 'lazy',
        }),
        el('span', { className: isPending ? 'pill pill-saffron-solid gallery-day-badge' : 'pill pill-secondary gallery-day-badge', text: `${isPending ? 'Pending' : 'Approved'} • ${it.status || 'Lost'}` }),
      ),
      el(
        'div',
        { className: 'fest-card-pad stack-xs' },
        el('div', { className: 'font-bold', text: it.description || it.name }),
        it.contactName ? el('div', { className: 'text-sm muted-text', text: `Name: ${it.contactName}` }) : null,
        it.contactPhone
          ? el('a', { href: safeTelHref(it.contactPhone), className: 'text-sm font-bold text-primary' }, `Call: ${it.contactPhone}`)
          : null,
        el(
          'div',
          { className: 'row-wrap mt-sm' },
          isPending
            ? el(
                'button',
                {
                  type: 'button',
                  className: 'btn btn-primary btn-sm',
                  onClick: async () => {
                    try {
                      await approveDriveItem(dUrl, it.fileId);
                      it.approved = true;
                      showToast('Report approved');
                      rerender();
                    } catch (err) {
                      showToast(err?.message || 'Approve failed');
                    }
                  },
                },
                icon('check', 14),
                'Approve',
              )
            : null,
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-danger btn-sm',
              onClick: async () => {
                try {
                  await deleteDriveItem(dUrl, it.fileId);
                  adminUi.lfAdminItems = items.filter((x) => x.fileId !== it.fileId);
                  showToast('Report deleted');
                  rerender();
                } catch (err) {
                  showToast(err?.message || 'Delete failed');
                }
              },
            },
            icon('trash', 14),
            s.delete_button,
          ),
        ),
      ),
    );

  host.appendChild(
    el(
      'div',
      { className: 'stack-md' },
      el('div', { className: 'row-between' }, el('h2', { className: 'section-title', text: `Pending Review (${pending.length})` }), el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: loadAdminItems }, icon('refresh', 14), s.refresh_button)),
      pending.length === 0 ? el('div', { className: 'fest-card fest-card-muted fest-card-pad text-sm muted-text', text: 'No pending reports.' }) : el('div', { className: 'gallery-grid' }, ...pending.map((it) => buildCard(it, true))),
      el('h2', { className: 'section-title', text: `Approved (${approved.length})` }),
      approved.length === 0 ? el('div', { className: 'fest-card fest-card-muted fest-card-pad text-sm muted-text', text: 'No approved reports yet.' }) : el('div', { className: 'gallery-grid' }, ...approved.map((it) => buildCard(it, false))),
    ),
  );
}

function renderStaffTab(host, rerender) {
  const s = strings();
  const loadStaff = () => {
    adminUi.staffLoading = true;
    listStaffAccounts()
      .then((rows) => {
        adminUi.staffList = rows;
        adminUi.staffLoading = false;
        rerender();
      })
      .catch((err) => {
        adminUi.staffList = [];
        adminUi.staffLoading = false;
        showToast(translateSupabaseError(err, state.prefs.lang));
        rerender();
      });
  };
  if (adminUi.staffList === null && !adminUi.staffLoading) loadStaff();

  const uidIn = el('input', { id: 'st-uid', type: 'text', className: 'input-field', placeholder: 'e.g. stage_coord1', required: true });
  const nameIn = el('input', { id: 'st-name', type: 'text', className: 'input-field', placeholder: 'Full Name', required: true });
  const pwIn = el('input', { id: 'st-pw', type: 'password', className: 'input-field', placeholder: 'Min 12 chars, letters + digits', required: true, minLength: '12' });
  const roleSel = el(
    'select',
    { id: 'st-role', className: 'input-field' },
    ...['organiser', 'official', 'developer', 'super_admin'].map((r) => el('option', { value: r, text: r })),
  );

  const createForm = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      onSubmit: async (e) => {
        e.preventDefault();
        if (!isStrongStaffPassword(pwIn.value)) {
          showToast('Password must be 12+ characters with at least one letter and one digit.');
          return;
        }
        try {
          await createStaffAccount({
            userId: uidIn.value.trim().toLowerCase(),
            displayName: nameIn.value.trim(),
            password: pwIn.value,
            role: roleSel.value,
          });
          showToast('Staff account created');
          loadStaff();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang));
        }
      },
    },
    el('h2', { className: 'section-title', text: 'Create Staff Account' }),
    el('div', { className: 'grid-2' }, fieldGroup('st-uid', 'User ID (no @domain)', uidIn), fieldGroup('st-name', 'Display Name', nameIn)),
    el('div', { className: 'grid-2' }, fieldGroup('st-role', 'Role', roleSel), fieldGroup('st-pw', 'Temporary Password', pwIn)),
    el('button', { type: 'submit', className: 'btn btn-primary' }, icon('plus', 16), 'Create Account'),
  );

  const rows = adminUi.staffList || [];
  const table = el(
    'div',
    { className: 'fest-card fest-card-pad table-wrap' },
    el(
      'table',
      { className: 'data-table' },
      el('thead', {}, el('tr', {}, el('th', { text: 'Name' }), el('th', { text: 'User ID' }), el('th', { text: 'Role' }), el('th', { text: 'Status' }), el('th', { text: 'Actions' }))),
      el(
        'tbody',
        {},
        ...rows.map((st) => {
          const resetPwIn = el('input', { type: 'password', className: 'input-field', placeholder: 'New 12+ char password', 'aria-label': `New password for ${st.userId}` });
          return el(
            'tr',
            {},
            el('td', { text: st.displayName }),
            el('td', { text: st.userId }),
            el('td', { text: st.role }),
            el('td', {}, el('span', { className: st.disabled ? 'pill pill-alert' : 'pill pill-status-open', text: st.disabled ? 'Disabled' : 'Active' })),
            el(
              'td',
              {},
              el(
                'div',
                { className: 'stack-xs' },
                el(
                  'div',
                  { className: 'row-wrap' },
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-outline btn-sm',
                      onClick: async () => {
                        try {
                          await updateStaffAccount(st.id, { disabled: !st.disabled });
                          showToast(st.disabled ? 'Account enabled' : 'Account disabled');
                          loadStaff();
                        } catch (err) {
                          showToast(translateSupabaseError(err, state.prefs.lang));
                        }
                      },
                    },
                    st.disabled ? 'Enable' : 'Disable',
                  ),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-danger btn-sm',
                      onClick: async () => {
                        try {
                          await deleteStaffAccount(st.id);
                          showToast('Account deleted');
                          loadStaff();
                        } catch (err) {
                          showToast(translateSupabaseError(err, state.prefs.lang));
                        }
                      },
                    },
                    s.delete_button,
                  ),
                ),
                el(
                  'div',
                  { className: 'row-center' },
                  resetPwIn,
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-secondary btn-sm',
                      onClick: async () => {
                        if (!isStrongStaffPassword(resetPwIn.value)) {
                          showToast('Password must be 12+ characters with at least one letter and one digit.');
                          return;
                        }
                        try {
                          await resetStaffPassword(st.id, resetPwIn.value);
                          resetPwIn.value = '';
                          showToast('Password reset');
                        } catch (err) {
                          showToast(translateSupabaseError(err, state.prefs.lang));
                        }
                      },
                    },
                    icon('key', 14),
                    'Reset',
                  ),
                ),
              ),
            ),
          );
        }),
      ),
    ),
  );

  host.appendChild(el('div', { className: 'stack-md' }, createForm, table));
}

function renderAuditTab(host, rerender) {
  const loadLogs = () => {
    adminUi.auditLoading = true;
    listAuditLogs()
      .then((rows) => {
        adminUi.auditLogs = rows;
        adminUi.auditLoading = false;
        rerender();
      })
      .catch((err) => {
        adminUi.auditLogs = [];
        adminUi.auditLoading = false;
        showToast(translateSupabaseError(err, state.prefs.lang));
        rerender();
      });
  };
  if (adminUi.auditLogs === null && !adminUi.auditLoading) loadLogs();
  const rows = adminUi.auditLogs || [];
  host.appendChild(
    el(
      'div',
      { className: 'stack-sm' },
      el('div', { className: 'row-between' }, el('h2', { className: 'section-title', text: 'Audit Log' }), el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: loadLogs }, icon('refresh', 14), 'Refresh')),
      el(
        'div',
        { className: 'fest-card fest-card-pad table-wrap' },
        el(
          'table',
          { className: 'data-table' },
          el('thead', {}, el('tr', {}, el('th', { text: 'Time' }), el('th', { text: 'Action' }), el('th', { text: 'Target' }), el('th', { text: 'Actor' }))),
          el(
            'tbody',
            {},
            ...rows.map((r) =>
              el(
                'tr',
                {},
                el('td', { text: formatDisplayDate(r.created_at, '—') }),
                el('td', { text: String(r.action || '') }),
                el('td', { text: String(r.target || '') }),
                el('td', { text: String(r.actor_id || '') }),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// Entry Point
// ---------------------------------------------------------------------------

export function renderAdmin(container, rerender) {
  const s = strings();
  if (!state.staff) {
    renderLogin(container, rerender);
    return;
  }
  if (!RoleGuard.canAccessAdmin(state.staff.role, state.staff.disabled)) {
    clearStaff();
    renderLogin(container, rerender);
    return;
  }
  if (state.staff.mustChangePassword) {
    renderForcePasswordChange(container, rerender);
    return;
  }

  const canContent = RoleGuard.canManageContent(state.staff.role, state.staff.disabled);
  const canStaff = RoleGuard.canManageStaff(state.staff.role, state.staff.disabled);

  const tabs = [];
  if (canContent) {
    tabs.push({ id: 'notices', label: 'Notices' });
    tabs.push({ id: 'events', label: 'Events' });
    tabs.push({ id: 'venues', label: 'Venues' });
    tabs.push({ id: 'gallery', label: 'Gallery' });
  }
  tabs.push({ id: 'lost_found', label: 'Lost & Found' });
  if (canStaff) {
    tabs.push({ id: 'contacts', label: 'Contacts' });
    tabs.push({ id: 'staff', label: 'Staff' });
    tabs.push({ id: 'audit', label: 'Audit Log' });
  }
  if (!tabs.some((t) => t.id === adminUi.tab)) {
    adminUi.tab = tabs[0].id;
  }

  const panelHost = el('div', { className: 'stack-md' });
  if (adminUi.tab === 'notices' && canContent) renderNoticesTab(panelHost, rerender);
  else if (adminUi.tab === 'events' && canContent) renderEventsTab(panelHost, rerender);
  else if (adminUi.tab === 'venues' && canContent) renderVenuesTab(panelHost, rerender);
  else if (adminUi.tab === 'gallery' && canContent) renderGalleryTab(panelHost, rerender);
  else if (adminUi.tab === 'lost_found') renderLostFoundModerationTab(panelHost, rerender);
  else if (adminUi.tab === 'contacts' && canStaff) renderContactsTab(panelHost, rerender);
  else if (adminUi.tab === 'staff' && canStaff) renderStaffTab(panelHost, rerender);
  else if (adminUi.tab === 'audit' && canStaff) renderAuditTab(panelHost, rerender);

  const root = el(
    'div',
    { className: 'stack-md' },
    el(
      'div',
      { className: 'row-between-wrap' },
      pageHeader(s.tile_admin),
      el(
        'div',
        { className: 'row-wrap' },
        el('span', { className: 'pill pill-secondary', text: `${state.staff.displayName} (${state.staff.role})` }),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            onClick: async () => {
              await signOutStaffRemote();
              clearStaff();
              showToast('Signed out');
              rerender();
            },
          },
          icon('logout', 15),
          s.logout_button,
        ),
      ),
    ),
    el(
      'div',
      { className: 'chip-row', role: 'tablist' },
      ...tabs.map((t) =>
        el(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': adminUi.tab === t.id ? 'true' : 'false',
            className: adminUi.tab === t.id ? 'chip active' : 'chip',
            onClick: () => {
              adminUi.tab = t.id;
              rerender();
            },
          },
          t.label,
        ),
      ),
    ),
    panelHost,
  );

  clear(container);
  container.appendChild(root);
}
