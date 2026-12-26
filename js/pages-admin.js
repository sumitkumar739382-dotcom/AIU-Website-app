// Role-gated Staff Admin Console (/admin) — pure fetch Supabase + Apps Script
// Zero innerHTML, zero inline styles, CSP-safe
import {
  changeOwnPassword,
  createStaffAccount,
  deleteContact,
  deleteGalleryPhoto,
  deleteLostFoundItem,
  deleteNotice,
  deleteStaffAccount,
  isSupabaseConfigured,
  listAdminLostFound,
  listAuditLogs,
  listStaffAccounts,
  resetStaffPassword,
  signInStaff,
  signOutStaffRemote,
  translateSupabaseError,
  updateEvent,
  updateLostFoundStatus,
  updateStaffAccount,
  updateVenue,
  uploadGalleryPhoto,
  upsertAppConfig,
  upsertContact,
  upsertNotice,
} from './api.js';
import {
  clear,
  DAY_DATES,
  el,
  EVENT_CATEGORIES,
  extractYouTubeVideoId,
  formatDisplayDate,
  getDriveThumbnailUrl,
  isStrongStaffPassword,
  navigate,
  safeHttpsUrl,
  safeTelHref,
  youtubeWatchUrl,
} from './utils.js';
import { formatCategory } from './i18n.js';
import { icon } from './icons.js';
import { resolveGalleryImage } from './static-content.js';
import { confirmModal, createResilientImg } from './pages/common.js';
import {
  clearStaff,
  getLockoutState,
  notify,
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

function setBtnBusy(btn, busy, idleText = '', busyText = 'Saving…') {
  if (!btn) return;
  btn.disabled = busy;
  if (busy) {
    btn.setAttribute('aria-busy', 'true');
    btn.classList.add('btn-loading');
    if (busyText) btn.textContent = busyText;
  } else {
    btn.removeAttribute('aria-busy');
    btn.classList.remove('btn-loading');
    if (idleText) btn.textContent = idleText;
  }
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
        onClick: () => (window.history.length > 1 ? window.history.back() : navigate('/')),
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
    minLength: '8',
  });
  const confirmPw = el('input', {
    id: 'confirm-own-pw',
    type: 'password',
    className: 'input-field',
    autocomplete: 'new-password',
    required: true,
    minLength: '8',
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
          errBox.textContent = 'Password must be at least 8 characters with at least one letter and one number.';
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
    el('p', { className: 'text-sm muted-text m-0', text: 'For security, please set a new password (8+ characters with at least one letter and one digit).' }),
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
  const canManage = RoleGuard.canManageNotices(state.staff?.role, state.staff?.disabled);
  const editing = canManage ? adminUi.editingNotice : null;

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

  const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, editing ? 'Update Notice' : 'Publish Notice');

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      onSubmit: async (e) => {
        e.preventDefault();
        setBtnBusy(submitBtn, true, '', 'Saving…');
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
          showToast(editing ? 'Notice updated' : 'Notice published', 'success');
          rerender();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang), 'error');
          setBtnBusy(submitBtn, false, editing ? 'Update Notice' : 'Publish Notice');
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
      submitBtn,
      editing
        ? el('button', { type: 'button', className: 'btn btn-outline', onClick: () => { adminUi.editingNotice = null; rerender(); } }, s.cancel_button)
        : null,
    ),
  );

  const list =
    state.notices.length === 0
      ? el('div', { className: 'empty-state-flat text-sm muted-text', text: s.notices_publish_soon })
      : el(
          'div',
          { className: 'editorial-list' },
          ...state.notices.map((n) =>
            el(
              'div',
              { className: 'editorial-row row-between-wrap admin-notice-row' },
              el(
                'div',
                { className: 'flex-1 stack-xs' },
                el('div', { className: 'meta-line', text: [n.pinned ? s.pinned_badge : '', n.type.toUpperCase(), formatDisplayDate(n.createdAt, s.just_now)].filter(Boolean).join(' · ') }),
                el('div', { className: 'font-bold', text: n.title }),
              ),
              canManage
                ? el(
                    'div',
                    { className: 'row-wrap admin-notice-actions' },
                    el(
                      'button',
                      {
                        type: 'button',
                        className: 'btn btn-outline btn-sm',
                        onClick: async (ev) => {
                          const btn = ev.currentTarget;
                          setBtnBusy(btn, true, '', 'Saving…');
                          try {
                            await upsertNotice({ ...n, pinned: !n.pinned, createdBy: state.staff?.id || null });
                            await refreshData();
                            showToast(n.pinned ? 'Notice unpinned' : 'Notice pinned', 'success');
                            rerender();
                          } catch (err) {
                            showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                            setBtnBusy(btn, false, n.pinned ? 'Unpin' : 'Pin');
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
                          const ok = await confirmModal({
                            title: 'Delete Notice',
                            message: `Delete "${n.title}"? This action cannot be undone.`,
                            confirmLabel: s.delete_button,
                            danger: true,
                          });
                          if (!ok) return;
                          try {
                            await deleteNotice(n.id);
                            await refreshData();
                            showToast('Notice deleted', 'success');
                            rerender();
                          } catch (err) {
                            showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                          }
                        },
                      },
                      icon('trash', 14),
                      s.delete_button,
                    ),
                  )
                : null,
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

  const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, s.save_button);

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-md',
      onSubmit: async (e) => {
        e.preventDefault();
        setBtnBusy(saveBtn, true, '', 'Saving…');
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
          showToast('Event updated', 'success');
          rerender();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang), 'error');
          setBtnBusy(saveBtn, false, s.save_button);
        }
      },
    },
    fieldGroup('adm-ev-pick', 'Select Event to Edit', picker),
    el(
      'fieldset',
      { className: 'admin-fieldset stack-sm' },
      el('legend', { className: 'admin-legend', text: 'Basic Details' }),
      el('div', { className: 'grid-2' }, fieldGroup('adm-ev-title', 'Title', titleIn), fieldGroup('adm-ev-hindi', 'Hindi Name', hindiIn)),
      fieldGroup('adm-ev-cat', 'Category', catIn),
    ),
    el(
      'fieldset',
      { className: 'admin-fieldset stack-sm' },
      el('legend', { className: 'admin-legend', text: 'Schedule & Venue' }),
      el('div', { className: 'grid-2' }, fieldGroup('adm-ev-day', 'Day', daySel), fieldGroup('adm-ev-time', 'Start Time', timeIn)),
      fieldGroup('adm-ev-venue', 'Venue', venueSel),
    ),
    el(
      'fieldset',
      { className: 'admin-fieldset stack-sm' },
      el('legend', { className: 'admin-legend', text: 'Coordinator' }),
      el('div', { className: 'grid-2' }, fieldGroup('adm-ev-cname', 'Coordinator Name', coordNameIn), fieldGroup('adm-ev-cphone', 'Coordinator Phone', coordPhoneIn)),
    ),
    el(
      'fieldset',
      { className: 'admin-fieldset stack-sm' },
      el('legend', { className: 'admin-legend', text: 'Content & Rules' }),
      fieldGroup('adm-ev-desc', 'Description', descIn),
      fieldGroup('adm-ev-rules', 'Rules', rulesIn),
      fieldGroup('adm-ev-judging', 'Judging Criteria', judgingIn),
    ),
    el('div', {}, saveBtn),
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

  const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, s.save_button);

  const form = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      onSubmit: async (e) => {
        e.preventDefault();
        const rawMaps = mapsIn.value.trim();
        const cleanMaps = rawMaps ? safeHttpsUrl(rawMaps) : '';
        if (rawMaps && !cleanMaps) {
          mapsIn.setAttribute('aria-invalid', 'true');
          showToast('Google Maps URL must start with https://', 'error');
          mapsIn.focus();
          return;
        }
        mapsIn.removeAttribute('aria-invalid');
        setBtnBusy(saveBtn, true, '', 'Saving…');
        try {
          await updateVenue(venue.id, {
            name: nameIn.value.trim(),
            capacity: Number(capIn.value || 0),
            liveStatus: statusSel.value,
            coordinatorName: coordIn.value.trim(),
            mapsUrl: cleanMaps,
            howToReach: reachIn.value.trim(),
            description: descIn.value,
          });
          await refreshData();
          showToast('Venue updated', 'success');
          rerender();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang), 'error');
          setBtnBusy(saveBtn, false, s.save_button);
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
    el('div', {}, saveBtn),
  );
  host.appendChild(form);
}

function renderContactsTab(host, rerender) {
  const s = strings();
  const canAll = RoleGuard.canManageAll(state.staff?.role, state.staff?.disabled);
  const configured = isSupabaseConfigured();
  const editing = adminUi.editingContact;

  // Super Admin only: Home Page YouTube Live Stream control stored in public.app_config
  const currentLiveUrl = String(state.appConfig?.youtube_live_url || '').trim();
  const currentLiveId = extractYouTubeVideoId(currentLiveUrl);
  const liveWatchHref = youtubeWatchUrl(currentLiveUrl);
  const liveUrlIn = el('input', {
    id: 'adm-yt-live-url',
    type: 'text',
    inputmode: 'url',
    autocomplete: 'off',
    spellcheck: 'false',
    className: 'input-field',
    placeholder: 'https://www.youtube.com/live/VIDEO_ID or https://youtu.be/VIDEO_ID',
    value: currentLiveUrl,
  });
  const saveLiveBtn = el('button', { type: 'submit', className: 'btn btn-primary', disabled: !configured }, 'Save Stream Link');
  const clearLiveBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-outline',
      disabled: !configured || !currentLiveUrl,
      onClick: async () => {
        if (!canAll) return;
        setBtnBusy(clearLiveBtn, true, '', 'Clearing…');
        try {
          await upsertAppConfig('youtube_live_url', { url: '' });
          state.appConfig = { ...state.appConfig, youtube_live_url: '' };
          notify();
          showToast('Live stream turned off on home page', 'success');
          rerender();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang), 'error');
          setBtnBusy(clearLiveBtn, false, 'Turn Off / Clear');
        }
      },
    },
    'Turn Off / Clear',
  );

  const liveStreamCard = canAll
    ? el(
        'form',
        {
          className: 'fest-card fest-card-pad stack-sm',
          onSubmit: async (e) => {
            e.preventDefault();
            if (!canAll) return;
            const rawVal = liveUrlIn.value.trim();
            if (rawVal && !extractYouTubeVideoId(rawVal)) {
              showToast('Enter a valid HTTPS YouTube live/video link or 11-character video ID.', 'error');
              return;
            }
            setBtnBusy(saveLiveBtn, true, '', 'Saving…');
            try {
              const savedVal = rawVal;
              await upsertAppConfig('youtube_live_url', { url: savedVal });
              state.appConfig = { ...state.appConfig, youtube_live_url: savedVal };
              notify();
              showToast(savedVal ? 'YouTube live stream enabled on home page' : 'Live stream turned off on home page', 'success');
              rerender();
            } catch (err) {
              showToast(translateSupabaseError(err, state.prefs.lang), 'error');
              setBtnBusy(saveLiveBtn, false, 'Save Stream Link');
            }
          },
        },
        el(
          'div',
          { className: 'row-between-wrap' },
          el('h2', { className: 'section-title', text: 'Home Page YouTube Live Stream' }),
          el('span', {
            className: currentLiveId ? 'status-pill status-live' : 'status-pill status-upcoming',
            text: currentLiveId ? 'Live on Home' : 'Off',
          }),
        ),
        el('p', {
          className: 'm-0 text-sm muted-text',
          text: 'Paste a YouTube Live or video link to automatically play it at the top of the home page (muted for reliable browser autoplay). Leave blank and save — or click Turn Off / Clear — to hide it.',
        }),
        !configured
          ? el('p', { className: 'm-0 text-sm notice-alert-text', text: 'Connect Supabase to save the live stream setting.' })
          : null,
        fieldGroup('adm-yt-live-url', 'YouTube Live URL (HTTPS)', liveUrlIn),
        el(
          'div',
          { className: 'row-wrap' },
          saveLiveBtn,
          clearLiveBtn,
          liveWatchHref
            ? el('a', { href: liveWatchHref, target: '_blank', rel: 'noopener noreferrer', className: 'btn btn-outline btn-sm' }, 'Open on YouTube')
            : null,
          currentLiveId
            ? el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => navigate('/') }, 'Preview on Home')
            : null,
        ),
      )
    : null;

  const labelIn = el('input', { id: 'adm-c-label', type: 'text', className: 'input-field', value: editing?.label || '', required: true });
  const phoneIn = el('input', { id: 'adm-c-phone', type: 'tel', className: 'input-field', value: editing?.phone || '', required: true });
  const orderIn = el('input', { id: 'adm-c-order', type: 'number', className: 'input-field', value: String(editing?.order ?? 1) });

  const saveContactBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, s.save_button);

  host.appendChild(
    el(
      'div',
      { className: 'stack-md' },
      liveStreamCard,
      el(
        'form',
        {
          className: 'fest-card fest-card-pad stack-sm',
          onSubmit: async (e) => {
            e.preventDefault();
            setBtnBusy(saveContactBtn, true, '', 'Saving…');
            try {
              await upsertContact({
                id: editing?.id || '',
                label: labelIn.value.trim(),
                phone: phoneIn.value.trim(),
                order: Number(orderIn.value || 0),
              });
              adminUi.editingContact = null;
              await refreshData();
              showToast('Contact saved', 'success');
              rerender();
            } catch (err) {
              showToast(translateSupabaseError(err, state.prefs.lang), 'error');
              setBtnBusy(saveContactBtn, false, s.save_button);
            }
          },
        },
        el('h2', { className: 'section-title', text: editing ? 'Edit Helpline Contact' : 'Add Helpline Contact' }),
        fieldGroup('adm-c-label', 'Label / Desk Name', labelIn),
        el('div', { className: 'grid-2' }, fieldGroup('adm-c-phone', 'Phone', phoneIn), fieldGroup('adm-c-order', 'Order', orderIn)),
        el('div', { className: 'row-wrap' }, saveContactBtn, editing ? el('button', { type: 'button', className: 'btn btn-outline', onClick: () => { adminUi.editingContact = null; rerender(); } }, s.cancel_button) : null),
      ),
      el(
        'div',
        { className: 'editorial-list' },
        ...state.emergencyContacts.map((c) =>
          el(
            'div',
            { className: 'editorial-row row-between-wrap' },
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
                    const ok = await confirmModal({
                      title: 'Delete Contact',
                      message: `Remove "${c.label}" from helpline contacts?`,
                      confirmLabel: s.delete_button,
                      danger: true,
                    });
                    if (!ok) return;
                    try {
                      await deleteContact(c.id);
                      await refreshData();
                      showToast('Contact deleted', 'success');
                      rerender();
                    } catch (err) {
                      showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                    }
                  },
                },
                s.delete_button,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

function renderGalleryTab(host, rerender) {
  const s = strings();
  const canDelete = RoleGuard.canDeleteGallery(state.staff?.role, state.staff?.disabled);
  const configured = isSupabaseConfigured();
  let file = null;
  const fileIn = el('input', {
    id: 'adm-gal-file',
    type: 'file',
    accept: 'image/jpeg,image/png,image/webp',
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
  const btn = el('button', { type: 'submit', className: 'btn btn-primary', disabled: !configured }, icon('upload', 16), 'Upload Photo');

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
        btn.textContent = 'Compressing & uploading…';
        try {
          await uploadGalleryPhoto(file, {
            day: Number(daySel.value),
            caption: capIn.value.trim(),
          });
          file = null;
          fileIn.value = '';
          capIn.value = '';
          await refreshData();
          showToast('Uploaded to gallery', 'success');
          rerender();
        } catch (err) {
          const msg = err?.code ? translateSupabaseError(err, state.prefs.lang) : (err?.message || 'Upload failed.');
          showToast(msg, 'error');
          btn.disabled = false;
          btn.removeAttribute('aria-busy');
          btn.classList.remove('btn-loading');
          btn.textContent = 'Upload Photo';
        }
      },
    },
    el('h2', { className: 'section-title', text: 'Upload Gallery Photo' }),
    el('p', { className: 'text-sm muted-text m-0', text: 'Photos are compressed automatically in your browser (max 1600px JPEG, ≤ 2 MB) before uploading to Supabase Storage.' }),
    !configured ? el('div', { className: 'text-sm text-danger', text: 'Supabase is not configured in js/config.js.' }) : null,
    fieldGroup('adm-gal-file', 'Image (JPEG, PNG, WebP)', fileIn),
    el('div', { className: 'grid-2' }, fieldGroup('adm-gal-day', 'Festival Day', daySel), fieldGroup('adm-gal-cap', 'Caption', capIn)),
    el('div', {}, btn),
  );

  const list =
    state.gallery.length === 0
      ? el('div', { className: 'empty-state-flat text-sm muted-text', text: s.gallery_empty })
      : el(
          'div',
          { className: 'gallery-grid' },
          ...state.gallery.map((g) => {
            const thumb = getDriveThumbnailUrl(resolveGalleryImage(g.imageKey), 600);
            return el(
              'article',
              { className: 'gallery-item stack-xs' },
              el(
                'div',
                { className: 'gallery-card-media' },
                createResilientImg({ src: thumb, alt: g.title, width: '600', height: '450', loading: 'lazy' }),
              ),
              el('div', { className: 'meta-line', text: `Day ${g.day}` }),
              el('div', { className: 'font-bold', text: g.title }),
              g.caption ? el('div', { className: 'text-sm muted-text', text: g.caption }) : null,
              canDelete
                ? el(
                    'div',
                    {},
                    el(
                      'button',
                      {
                        type: 'button',
                        className: 'btn btn-danger btn-sm',
                        onClick: async () => {
                          const ok = await confirmModal({
                            title: 'Remove Gallery Photo',
                            message: `Remove "${g.title}" from the gallery?`,
                            confirmLabel: s.delete_button,
                            danger: true,
                          });
                          if (!ok) return;
                          try {
                            await deleteGalleryPhoto(g.id, g.storagePath || '');
                            await refreshData();
                            showToast('Removed from gallery', 'success');
                            rerender();
                          } catch (err) {
                            showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                          }
                        },
                      },
                      icon('trash', 14),
                      s.delete_button,
                    ),
                  )
                : null,
            );
          }),
        );

  host.appendChild(el('div', { className: 'stack-md' }, form, list));
}

function renderLostFoundModerationTab(host, rerender) {
  const s = strings();
  const canManage = RoleGuard.canManageLostFound(state.staff?.role, state.staff?.disabled);

  if (!isSupabaseConfigured()) {
    host.appendChild(el('div', { className: 'fest-card fest-card-pad empty-state', text: 'Supabase is not configured.' }));
    return;
  }

  const loadAdminItems = () => {
    adminUi.lfAdminLoading = true;
    listAdminLostFound()
      .then((list) => {
        adminUi.lfAdminItems = list;
        adminUi.lfAdminLoading = false;
        rerender();
      })
      .catch((err) => {
        adminUi.lfAdminItems = [];
        adminUi.lfAdminLoading = false;
        showToast(translateSupabaseError(err, state.prefs.lang), 'error');
        rerender();
      });
  };

  if (adminUi.lfAdminItems === null && !adminUi.lfAdminLoading) {
    loadAdminItems();
  }

  const items = adminUi.lfAdminItems || [];
  const openLost = items.filter((it) => it.kind === 'lost' && it.status === 'open');
  const openFound = items.filter((it) => it.kind === 'found' && it.status === 'open');
  const archived = items.filter((it) => it.status !== 'open');

  const statusLabel = (st) => {
    if (st === 'returned') return s.lf_status_returned;
    if (st === 'hidden') return s.lf_status_hidden;
    return s.lf_status_open;
  };

  const buildCard = (it) =>
    el(
      'article',
      { className: 'gallery-item stack-xs' },
      it.photoUrl
        ? el(
            'div',
            { className: 'gallery-card-media' },
            createResilientImg({
              src: it.photoUrl,
              alt: it.item || it.description || 'Lost & Found item',
              width: '800',
              height: '600',
              loading: 'lazy',
            }),
          )
        : null,
      el('div', {
        className: it.kind === 'found' ? 'meta-line font-bold text-success' : 'meta-line font-bold text-primary',
        text: `${it.kind === 'found' ? s.lf_status_found : s.lf_status_lost} · ${statusLabel(it.status)}`,
      }),
      it.item ? el('div', { className: 'font-bold', text: it.item }) : null,
      el('div', { className: 'text-sm', text: it.description }),
      it.place ? el('div', { className: 'text-sm muted-text', text: `${s.lf_place_prefix} ${it.place}` }) : null,
      it.itemDate ? el('div', { className: 'text-sm muted-text', text: `${s.lf_date_prefix} ${it.itemDate}` }) : null,
      it.reporterName ? el('div', { className: 'text-sm muted-text', text: `Name: ${it.reporterName}` }) : null,
      it.reporterPhone
        ? el('a', { href: safeTelHref(it.reporterPhone), className: 'text-sm text-link font-semibold' }, `Call: ${it.reporterPhone}`)
        : null,
      canManage
        ? el(
            'div',
            { className: 'row-wrap mt-sm' },
            it.status !== 'returned'
              ? el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-primary btn-sm',
                    onClick: async (ev) => {
                      const btn = ev.currentTarget;
                      setBtnBusy(btn, true, '', 'Saving…');
                      try {
                        await updateLostFoundStatus(it.id, 'returned');
                        it.status = 'returned';
                        showToast('Marked as returned', 'success');
                        rerender();
                      } catch (err) {
                        showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                        setBtnBusy(btn, false, 'Mark Returned');
                      }
                    },
                  },
                  'Mark Returned',
                )
              : null,
            it.status !== 'hidden'
              ? el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-outline btn-sm',
                    onClick: async (ev) => {
                      const btn = ev.currentTarget;
                      setBtnBusy(btn, true, '', 'Saving…');
                      try {
                        await updateLostFoundStatus(it.id, 'hidden');
                        it.status = 'hidden';
                        showToast('Item hidden', 'success');
                        rerender();
                      } catch (err) {
                        showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                        setBtnBusy(btn, false, 'Hide');
                      }
                    },
                  },
                  'Hide',
                )
              : el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-outline btn-sm',
                    onClick: async (ev) => {
                      const btn = ev.currentTarget;
                      setBtnBusy(btn, true, '', 'Saving…');
                      try {
                        await updateLostFoundStatus(it.id, 'open');
                        it.status = 'open';
                        showToast('Item restored', 'success');
                        rerender();
                      } catch (err) {
                        showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                        setBtnBusy(btn, false, 'Restore');
                      }
                    },
                  },
                  'Restore',
                ),
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-danger btn-sm',
                onClick: async () => {
                  const ok = await confirmModal({
                    title: 'Delete Lost & Found Report',
                    message: 'Permanently delete this report and its uploaded photo?',
                    confirmLabel: s.delete_button,
                    danger: true,
                  });
                  if (!ok) return;
                  try {
                    await deleteLostFoundItem(it.id, it.photoPath || '');
                    adminUi.lfAdminItems = items.filter((x) => x.id !== it.id);
                    showToast('Report deleted', 'success');
                    rerender();
                  } catch (err) {
                    showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                  }
                },
              },
              icon('trash', 14),
              s.delete_button,
            ),
          )
        : null,
    );

  host.appendChild(
    el(
      'div',
      { className: 'stack-md' },
      el(
        'div',
        { className: 'row-between-wrap' },
        el('h2', { className: 'section-title', text: `Found Items — Staff Only (${openFound.length})` }),
        el(
          'button',
          {
            type: 'button',
            className: adminUi.lfAdminLoading ? 'btn btn-outline btn-sm btn-loading' : 'btn btn-outline btn-sm',
            disabled: adminUi.lfAdminLoading,
            onClick: loadAdminItems,
          },
          s.refresh_button,
        ),
      ),
      openFound.length === 0
        ? el('div', { className: 'empty-state-flat text-sm muted-text', text: adminUi.lfAdminLoading ? s.loading_data : 'No open found items.' })
        : el('div', { className: 'gallery-grid' }, ...openFound.map(buildCard)),
      el('h2', { className: 'section-title', text: `Lost Items — Full Staff Details (${openLost.length})` }),
      openLost.length === 0
        ? el('div', { className: 'empty-state-flat text-sm muted-text', text: adminUi.lfAdminLoading ? s.loading_data : 'No open lost items.' })
        : el('div', { className: 'gallery-grid' }, ...openLost.map(buildCard)),
      archived.length > 0
        ? el(
            'div',
            { className: 'stack-sm' },
            el('h2', { className: 'section-title', text: `Returned / Hidden (${archived.length})` }),
            el('div', { className: 'gallery-grid' }, ...archived.map(buildCard)),
          )
        : null,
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
        showToast(translateSupabaseError(err, state.prefs.lang), 'error');
        rerender();
      });
  };
  if (adminUi.staffList === null && !adminUi.staffLoading) loadStaff();

  const uidIn = el('input', { id: 'st-uid', type: 'text', className: 'input-field', placeholder: 'e.g. stage_coord1', autocomplete: 'off', required: true });
  const nameIn = el('input', { id: 'st-name', type: 'text', className: 'input-field', placeholder: 'Full Name', autocomplete: 'off', required: true });
  const pwIn = el('input', { id: 'st-pw', type: 'password', className: 'input-field', placeholder: 'Min 8 chars, letters + digits', autocomplete: 'new-password', required: true, minLength: '8' });
  const roleSel = el(
    'select',
    { id: 'st-role', className: 'input-field' },
    ...['organiser', 'tech_volunteer', 'volunteer', 'super_admin'].map((r) => el('option', { value: r, text: r })),
  );
  const createBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Create Account');

  const createForm = el(
    'form',
    {
      className: 'fest-card fest-card-pad stack-sm',
      autocomplete: 'off',
      onSubmit: async (e) => {
        e.preventDefault();
        if (!isStrongStaffPassword(pwIn.value)) {
          showToast('Password must be 8+ characters with at least one letter and one digit.', 'error');
          pwIn.focus();
          return;
        }
        if (roleSel.value === 'volunteer' && (adminUi.staffList || []).some((st) => st.role === 'volunteer')) {
          showToast('Only one shared volunteer account is allowed.', 'error');
          return;
        }
        setBtnBusy(createBtn, true, '', 'Creating…');
        try {
          await createStaffAccount({
            userId: uidIn.value.trim().toLowerCase(),
            displayName: nameIn.value.trim(),
            password: pwIn.value,
            role: roleSel.value,
          });
          showToast('Staff account created', 'success');
          loadStaff();
        } catch (err) {
          showToast(translateSupabaseError(err, state.prefs.lang), 'error');
          setBtnBusy(createBtn, false, 'Create Account');
        }
      },
    },
    el('h2', { className: 'section-title', text: 'Create Staff Account' }),
    el('div', { className: 'grid-2' }, fieldGroup('st-uid', 'User ID (no @domain)', uidIn), fieldGroup('st-name', 'Display Name', nameIn)),
    el('div', { className: 'grid-2' }, fieldGroup('st-role', 'Role', roleSel), fieldGroup('st-pw', 'Temporary Password', pwIn)),
    el('div', {}, createBtn),
  );

  const rows = adminUi.staffList || [];
  const table =
    adminUi.staffLoading && rows.length === 0
      ? el('div', { className: 'empty-state-flat text-sm muted-text', text: s.loading_data })
      : rows.length === 0
        ? el('div', { className: 'empty-state-flat text-sm muted-text', text: s.empty_results })
        : el(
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
                  const isSelf = st.id === state.staff?.id;
                  const resetPwIn = el('input', { type: 'password', className: 'input-field', placeholder: 'New 8+ char password', autocomplete: 'new-password', minLength: '8', 'aria-label': `New password for ${st.userId}` });
                  return el(
                    'tr',
                    {},
                    el('td', { text: isSelf ? `${st.displayName} (You)` : st.displayName }),
                    el('td', { text: st.userId }),
                    el('td', { text: st.role }),
                    el('td', {}, el('span', { className: st.disabled ? 'status-label status-closed' : 'status-label status-open', text: st.disabled ? 'Disabled' : 'Active' })),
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
                              disabled: isSelf,
                              onClick: async () => {
                                const actionLabel = st.disabled ? 'Enable' : 'Disable';
                                const ok = await confirmModal({
                                  title: `${actionLabel} Staff Account`,
                                  message: `${actionLabel} access for ${st.displayName} (${st.userId})?`,
                                  confirmLabel: actionLabel,
                                  danger: !st.disabled,
                                });
                                if (!ok) return;
                                try {
                                  await updateStaffAccount(st.id, { disabled: !st.disabled });
                                  showToast(st.disabled ? 'Account enabled' : 'Account disabled', 'success');
                                  loadStaff();
                                } catch (err) {
                                  showToast(translateSupabaseError(err, state.prefs.lang), 'error');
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
                              disabled: isSelf,
                              onClick: async () => {
                                const ok = await confirmModal({
                                  title: 'Delete Staff Account',
                                  message: `Permanently delete ${st.displayName} (${st.userId})? This cannot be undone.`,
                                  confirmLabel: s.delete_button,
                                  danger: true,
                                });
                                if (!ok) return;
                                try {
                                  await deleteStaffAccount(st.id);
                                  showToast('Account deleted', 'success');
                                  loadStaff();
                                } catch (err) {
                                  showToast(translateSupabaseError(err, state.prefs.lang), 'error');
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
                              disabled: isSelf,
                              onClick: async (ev) => {
                                if (!isStrongStaffPassword(resetPwIn.value)) {
                                  showToast('Password must be 8+ characters with at least one letter and one digit.', 'error');
                                  resetPwIn.focus();
                                  return;
                                }
                                const btn = ev.currentTarget;
                                setBtnBusy(btn, true, '', 'Resetting…');
                                try {
                                  await resetStaffPassword(st.id, resetPwIn.value);
                                  resetPwIn.value = '';
                                  showToast('Password reset', 'success');
                                } catch (err) {
                                  showToast(translateSupabaseError(err, state.prefs.lang), 'error');
                                } finally {
                                  setBtnBusy(btn, false, 'Reset');
                                }
                              },
                            },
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
  const s = strings();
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
        showToast(translateSupabaseError(err, state.prefs.lang), 'error');
        rerender();
      });
  };
  if (adminUi.auditLogs === null && !adminUi.auditLoading) loadLogs();
  const rows = adminUi.auditLogs || [];
  host.appendChild(
    el(
      'div',
      { className: 'stack-sm' },
      el('div', { className: 'row-between-wrap' }, el('h2', { className: 'section-title', text: 'Audit Log' }), el('button', { type: 'button', className: adminUi.auditLoading ? 'btn btn-outline btn-sm btn-loading' : 'btn btn-outline btn-sm', disabled: adminUi.auditLoading, onClick: loadLogs }, s.refresh_button)),
      adminUi.auditLoading && rows.length === 0
        ? el('div', { className: 'empty-state-flat text-sm muted-text', text: s.loading_data })
        : rows.length === 0
          ? el('div', { className: 'empty-state-flat text-sm muted-text', text: s.empty_results })
          : el(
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
  if (RoleGuard.mustForcePasswordChange(state.staff.role, state.staff.mustChangePassword)) {
    renderForcePasswordChange(container, rerender);
    return;
  }

  const allowedIds = RoleGuard.allowedAdminTabs(state.staff.role, state.staff.disabled);
  const tabLabels = {
    notices: 'Notices',
    events: 'Events',
    venues: 'Venues',
    gallery: 'Gallery',
    lost_found: 'Lost & Found',
    contacts: 'Contacts',
    staff: 'Staff',
    audit: 'Audit Log',
  };
  const tabs = allowedIds.map((id) => ({ id, label: tabLabels[id] || id }));
  if (!tabs.some((t) => t.id === adminUi.tab)) {
    adminUi.tab = tabs[0].id;
  }

  const canAll = RoleGuard.canManageAll(state.staff.role, state.staff.disabled);
  const canNotices = RoleGuard.canPostNotices(state.staff.role, state.staff.disabled);
  const canGallery = RoleGuard.canUploadGallery(state.staff.role, state.staff.disabled);
  const canViewLf = RoleGuard.canViewLostFound(state.staff.role, state.staff.disabled);
  const canStaff = RoleGuard.canManageStaff(state.staff.role, state.staff.disabled);

  const panelHost = el('div', { className: 'stack-md' });
  if (adminUi.tab === 'notices' && canNotices) renderNoticesTab(panelHost, rerender);
  else if (adminUi.tab === 'events' && canAll) renderEventsTab(panelHost, rerender);
  else if (adminUi.tab === 'venues' && canAll) renderVenuesTab(panelHost, rerender);
  else if (adminUi.tab === 'gallery' && canGallery) renderGalleryTab(panelHost, rerender);
  else if (adminUi.tab === 'lost_found' && canViewLf) renderLostFoundModerationTab(panelHost, rerender);
  else if (adminUi.tab === 'contacts' && canAll) renderContactsTab(panelHost, rerender);
  else if (adminUi.tab === 'staff' && canStaff) renderStaffTab(panelHost, rerender);
  else if (adminUi.tab === 'audit' && canAll) renderAuditTab(panelHost, rerender);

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
        el('span', { className: 'meta-line font-semibold', text: `${state.staff.displayName} (${state.staff.role})` }),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            onClick: async () => {
              await signOutStaffRemote();
              clearStaff();
              showToast('Signed out', 'info');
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
