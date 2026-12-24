import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, CloudUpload, Edit2, KeyRound, LogOut, Plus, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { APP_VERSION_CODE } from '../i18n/strings';
import {
  createStaffAccount,
  deleteContingent,
  deleteEvent,
  deleteGalleryImage,
  deleteNotice,
  deletePerformer,
  deleteStaffMember,
  insertGalleryImage,
  postNotice,
  reorderPerformers,
  resetStaffPassword,
  saveDriveGalleryUrl,
  seedSampleDataToCloud,
  updateAppConfig,
  upsertContingent,
  upsertEvent,
  upsertPerformer,
  upsertStaffMember,
  upsertVenue,
} from '../lib/festRepository';
import { getRoleDisplayName, isSuperAdminRole, RoleGuard, type FestEvent, type StaffMember, type Venue } from '../types/fest';
import { formatFirestoreDate, LiveStatusBadge, PageTopBar } from '../components/CommonUI';
import {
  ContingentEditorModal,
  EventEditorModal,
  GalleryDriveUploadModal,
  NoticeComposerModal,
  PerformerScheduleManagerModal,
  ResetStaffPasswordModal,
  StaffEditorModal,
  VenueEditorModal,
} from './AdminDialogs';
import { ImportDataTab } from './ImportDataTab';

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    strings,
    staffSession,
    eventsState,
    venuesState,
    noticesState,
    contingentsState,
    galleryState,
    driveGalleryUrl,
    participantsList,
    staffList,
    auditLogs,
    appConfig,
    signOutStaff,
    showMessage,
  } = useFest();

  const isAuth =
    staffSession.kind === 'authenticated' &&
    RoleGuard.canAccessAdmin(staffSession.role, staffSession.staff.disabled);

  const canManageContent =
    staffSession.kind === 'authenticated' &&
    RoleGuard.canManageFestivalContent(staffSession.role, staffSession.staff.disabled);
  const canDeleteNotices =
    staffSession.kind === 'authenticated' &&
    RoleGuard.canManageNotices(staffSession.role, staffSession.staff.disabled);
  const isDeveloper =
    staffSession.kind === 'authenticated' &&
    RoleGuard.canManageStaffAccounts(staffSession.role, staffSession.staff.disabled);

  const tabs = useMemo(() => {
    const t: string[] = [];
    if (canManageContent) t.push('Events', 'Venues');
    t.push('Notices');
    if (canManageContent) t.push('Contingents', 'Gallery', 'Import Data', 'Participants');
    if (isDeveloper) t.push('Dev & Staff', 'Audit Log');
    return t;
  }, [canManageContent, isDeveloper]);

  const [activeTab, setActiveTab] = useState(tabs[0] || 'Notices');
  useEffect(() => {
    if (!tabs.includes(activeTab)) {
      setActiveTab(tabs[0] || 'Notices');
    }
  }, [tabs, activeTab]);

  const [editingEvent, setEditingEvent] = useState<FestEvent | null>(null);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [managingEvent, setManagingEvent] = useState<FestEvent | null>(null);
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null);
  const [showAddVenue, setShowAddVenue] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [showContingentModal, setShowContingentModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [resettingStaff, setResettingStaff] = useState<StaffMember | null>(null);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showGalleryUploadModal, setShowGalleryUploadModal] = useState(false);
  const [driveUrlInput, setDriveUrlInput] = useState('');

  const [participantQuery, setParticipantQuery] = useState('');
  const [maintenanceChecked, setMaintenanceChecked] = useState(appConfig.maintenanceMode);
  const [bannerText, setBannerText] = useState(appConfig.bannerMessage);
  const [minVersionText, setMinVersionText] = useState(String(appConfig.minSupportedVersionCode || 1));

  useEffect(() => {
    setMaintenanceChecked(appConfig.maintenanceMode);
    setBannerText(appConfig.bannerMessage);
    setMinVersionText(String(appConfig.minSupportedVersionCode || 1));
  }, [appConfig]);

  if (!isAuth || staffSession.kind !== 'authenticated') {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.tile_admin} />
        <div className="fest-card fest-card-pad stack-sm" style={{ textAlign: 'center', padding: 32 }}>
          <p style={{ margin: 0 }}>Staff authorization required.</p>
          <div>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/staff-login')}>
              {strings.staff_login_button}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (staffSession.requiresPasswordChange) {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.set_new_password_title} />
        <div className="fest-card fest-card-pad stack-sm" style={{ textAlign: 'center', padding: 32 }}>
          <p style={{ margin: 0 }}>{strings.set_new_password_desc}</p>
          <div>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/staff-login')}>
              {strings.set_new_password_title}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeDeveloperCount = staffList.filter((s) => isSuperAdminRole(s.role) && !s.disabled).length;
  const filteredParticipants = participantsList.filter((p) => {
    const q = participantQuery.trim().toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.university.toLowerCase().includes(q) ||
      p.event.toLowerCase().includes(q)
    );
  });

  const runAction = async (fn: () => Promise<void>, okMsg: string) => {
    try {
      await fn();
      showMessage(okMsg);
    } catch (err) {
      showMessage((err as Error).message || 'Action failed.');
    }
  };

  return (
    <div className="stack-md">
      <header className="top-app-bar" style={{ borderRadius: 16 }}>
        <div className="top-bar-left">
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/')}>
            ← {strings.nav_home}
          </button>
          <h1 className="top-bar-title">
            {strings.tile_admin} • {staffSession.role.toUpperCase()}
          </h1>
        </div>
        <button type="button" className="btn btn-outline" onClick={() => setShowLogoutConfirm(true)}>
          <LogOut size={16} />
          {strings.logout_button}
        </button>
      </header>

      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="chip-row">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`chip ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'Events' && (
          <button type="button" className="btn btn-primary" onClick={() => setShowAddEvent(true)}>
            <Plus size={16} /> Add Event
          </button>
        )}
        {activeTab === 'Venues' && (
          <button type="button" className="btn btn-primary" onClick={() => setShowAddVenue(true)}>
            <Plus size={16} /> Add Venue
          </button>
        )}
        {activeTab === 'Notices' && (
          <button type="button" className="btn btn-primary" onClick={() => setShowNoticeModal(true)}>
            <Plus size={16} /> Publish Notice
          </button>
        )}
        {activeTab === 'Contingents' && (
          <button type="button" className="btn btn-primary" onClick={() => setShowContingentModal(true)}>
            <Plus size={16} /> Add Contingent
          </button>
        )}
        {activeTab === 'Dev & Staff' && (
          <button type="button" className="btn btn-primary" onClick={() => setShowAddStaff(true)}>
            <Plus size={16} /> Add Staff
          </button>
        )}
      </div>

      {activeTab === 'Events' && (
        <div className="stack-sm">
          {eventsState.data.map((ev) => (
            <div key={ev.id} className="fest-card fest-card-pad row-between">
              <div>
                <div style={{ fontWeight: 700 }}>{ev.title}</div>
                <div className="muted-text" style={{ fontSize: '0.84rem' }}>
                  {ev.day > 0 ? `Day ${ev.day} • ${ev.startTime}` : 'Schedule: TBA'} • {ev.category}
                </div>
              </div>
              <div className="row-center">
                <button type="button" className="icon-btn" title="Manage performers schedule" onClick={() => setManagingEvent(ev)}>
                  <Clock size={17} />
                </button>
                <button type="button" className="icon-btn" title="Edit event" onClick={() => setEditingEvent(ev)}>
                  <Edit2 size={17} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Delete event"
                  onClick={() => runAction(() => deleteEvent(ev.id), 'Event deleted')}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Venues' && (
        <div className="stack-sm">
          {venuesState.data.map((v) => (
            <div key={v.id} className="fest-card fest-card-pad stack-sm">
              <div className="row-between">
                <div>
                  <div style={{ fontWeight: 700 }}>{v.name}</div>
                  <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                    Pin: ({v.mapX.toFixed(2)}, {v.mapY.toFixed(2)})
                  </div>
                </div>
                <div className="row-center">
                  {v.liveStatus && <LiveStatusBadge status={v.liveStatus} />}
                  <button type="button" className="icon-btn" onClick={() => setEditingVenue(v)}>
                    <Edit2 size={17} />
                  </button>
                </div>
              </div>
              <div className="chip-row">
                {['Open', 'In Progress', 'Crowded', 'Closed'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`chip ${v.liveStatus === status ? 'active' : ''}`}
                    onClick={() => runAction(() => upsertVenue({ ...v, liveStatus: status }), `Venue status: ${status}`)}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Notices' && (
        <div className="stack-sm">
          {noticesState.data.map((n) => (
            <div key={n.id} className="fest-card fest-card-pad row-between">
              <div>
                <div style={{ fontWeight: 700 }}>[{n.type.toUpperCase()}] {n.title}</div>
                <div className="muted-text" style={{ fontSize: '0.85rem' }}>{n.body}</div>
              </div>
              {canDeleteNotices && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => runAction(() => deleteNotice(n.id), 'Notice deleted')}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Contingents' && (
        <div className="stack-sm">
          {contingentsState.data.map((c) => (
            <div key={c.id} className="fest-card fest-card-pad row-between">
              <div>
                <div style={{ fontWeight: 700 }}>{c.universityName}</div>
                <div className="muted-text" style={{ fontSize: '0.84rem' }}>{c.state} • {c.contactPerson}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => runAction(() => deleteContingent(c.id), 'Contingent removed')}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Gallery' && (
        <div className="stack-md">
          <div className="fest-card fest-card-pad stack-sm">
            <h3 style={{ margin: 0 }}>Google Drive Gallery Integration</h3>
            {isDeveloper && (
              <>
                <div className="muted-text" style={{ fontSize: '0.84rem' }}>
                  {driveGalleryUrl.trim()
                    ? 'Google Drive is connected. Enter a new Web App URL only if you want to replace it.'
                    : 'Google Drive is not configured yet. Paste your Apps Script Web App URL to connect.'}
                </div>
                <div className="row-center" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="password"
                    autoComplete="off"
                    className="input-field"
                    style={{ flex: 1, minWidth: 220 }}
                    placeholder="Paste new Google Drive Web App URL to update"
                    value={driveUrlInput}
                    onChange={(e) => setDriveUrlInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!driveUrlInput.trim()}
                    onClick={() =>
                      runAction(async () => {
                        await saveDriveGalleryUrl(driveUrlInput);
                        setDriveUrlInput('');
                      }, 'Google Drive URL updated')
                    }
                  >
                    Save URL
                  </button>
                </div>
              </>
            )}
            <div className="row-center" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowGalleryUploadModal(true)}
              >
                <Upload size={16} />
                Upload to Google Drive
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={!driveGalleryUrl.trim()}
                onClick={() =>
                  runAction(async () => {
                    const { fetchImagesFromGoogleDrive } = await import('../lib/googleDriveGallery');
                    const imgs = await fetchImagesFromGoogleDrive(driveGalleryUrl, 'gallery');
                    const existing = new Set(galleryState.data.map((g) => g.imageKey));
                    let added = 0;
                    for (const im of imgs) {
                      if (!existing.has(im.imageUrl)) {
                        await insertGalleryImage({
                          storagePath: `${im.featured ? 'gdrive:featured:' : 'gdrive:'}${im.fileId}`,
                          imageUrl: im.imageUrl,
                          day: im.day,
                          caption: im.caption || im.name,
                        });
                        added += 1;
                      }
                    }
                    showMessage(added > 0 ? `Synced ${added} new images from Google Drive` : 'Gallery is already up to date with Google Drive');
                  }, 'Google Drive sync complete')
                }
              >
                <RefreshCw size={16} />
                Sync from Google Drive
              </button>
            </div>
          </div>

          <h3 style={{ margin: 0 }}>Gallery Images ({galleryState.data.length})</h3>
          <div className="stack-sm">
            {galleryState.data.map((g) => (
              <div key={g.id} className="fest-card fest-card-pad row-between">
                <div className="row-center" style={{ gap: 12 }}>
                  <img
                    src={g.imageKey.startsWith('http') || g.imageKey.startsWith('/') ? g.imageKey : '/images/img_bhu_hero_banner.jpg'}
                    alt={g.title}
                    style={{ width: 56, height: 42, objectFit: 'cover', borderRadius: 8 }}
                  />
                  <div>
                    <div style={{ fontWeight: 700 }}>{g.title || 'Untitled'}</div>
                    <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                      Day {g.day} {g.featured ? '• Featured in Carousel' : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => runAction(() => deleteGalleryImage(g.id), 'Gallery image deleted')}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'Import Data' && <ImportDataTab />}

      {activeTab === 'Participants' && (
        <div className="stack-sm">
          <div className="fest-card fest-card-secondary fest-card-pad" style={{ fontSize: '0.86rem' }}>
            Private Staff View ({participantsList.length} registered participants). Contact information is never exposed to public screens.
          </div>
          <div className="search-box">
            <Search size={18} className="search-box-icon" />
            <input
              type="search"
              className="input-field"
              placeholder="Filter participants, university, or event"
              value={participantQuery}
              onChange={(e) => setParticipantQuery(e.target.value)}
            />
          </div>
          {filteredParticipants.map((p) => (
            <div key={p.id} className="fest-card fest-card-pad">
              <div style={{ fontWeight: 700 }}>{p.name} (Team: {p.teamSize})</div>
              <div style={{ fontSize: '0.86rem' }}>{p.university} • {p.event}</div>
              {(p.phone || p.email) && (
                <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                  {[p.phone, p.email].filter(Boolean).join(' • ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Dev & Staff' && (
        <div className="stack-md">
          <div className="fest-card fest-card-pad stack-sm">
            <h3 style={{ margin: 0 }}>Festival Counts & Config</h3>
            <div className="muted-text" style={{ fontSize: '0.88rem' }}>
              Events: {eventsState.data.length} • Venues: {venuesState.data.length} • Notices: {noticesState.data.length} • Contingents:{' '}
              {contingentsState.data.length} • Participants: {participantsList.length}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => runAction(seedSampleDataToCloud, 'Brochure dataset synced to Supabase')}
            >
              <CloudUpload size={17} />
              Sync Kashi Yuva Mahotsav Data to Supabase
            </button>
            <label className="row-between" style={{ cursor: 'pointer', padding: '6px 0' }}>
              <span style={{ fontWeight: 600 }}>Maintenance Mode</span>
              <input
                type="checkbox"
                checked={maintenanceChecked}
                onChange={(e) => {
                  const next = e.target.checked;
                  setMaintenanceChecked(next);
                  runAction(
                    () => updateAppConfig(next, bannerText, Number.parseInt(minVersionText, 10) || 1),
                    `Maintenance mode ${next ? 'enabled' : 'disabled'}`,
                  );
                }}
              />
            </label>
            <div>
              <label className="field-label">Maintenance Banner Message</label>
              <input className="input-field" value={bannerText} onChange={(e) => setBannerText(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Minimum Supported Version Code (current={APP_VERSION_CODE})</label>
              <input
                className="input-field"
                type="number"
                min={1}
                value={minVersionText}
                onChange={(e) => setMinVersionText(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-outline btn-full"
              onClick={() =>
                runAction(
                  () => updateAppConfig(maintenanceChecked, bannerText, Number.parseInt(minVersionText, 10) || 1),
                  'App configuration saved',
                )
              }
            >
              Save App Config
            </button>
          </div>

          <div className="fest-card fest-card-secondary fest-card-pad" style={{ fontSize: '0.86rem' }}>
            Super Admins can create fellow admin accounts, update roles/status, reset another admin's password, or delete non-self staff accounts below.
          </div>

          <h3 style={{ margin: 0 }}>Staff Accounts ({staffList.length})</h3>
          <div className="stack-sm">
            {staffList.map((m) => {
              const isSelf = m.id === staffSession.uid;
              const isLastActiveDev = isSuperAdminRole(m.role) && !m.disabled && activeDeveloperCount <= 1;
              return (
                <div key={m.id} className="fest-card fest-card-pad row-between">
                  <div>
                    <div style={{ fontWeight: 700 }}>{m.displayName} ({m.userId})</div>
                    <div style={{ fontSize: '0.85rem' }}>Role: {getRoleDisplayName(m.role)} • Disabled: {String(m.disabled)}</div>
                    <div className="muted-text" style={{ fontSize: '0.78rem' }}>
                      Last login: {formatFirestoreDate(m.lastLoginAt, 'Never')}
                    </div>
                  </div>
                  <div className="row-center">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit role & status"
                      aria-label="Edit role & status"
                      onClick={() => setEditingStaff(m)}
                    >
                      <Edit2 size={17} />
                    </button>
                    {!isSelf && (
                      <button
                        type="button"
                        className="icon-btn"
                        title="Reset password"
                        aria-label="Reset password"
                        onClick={() => setResettingStaff(m)}
                      >
                        <KeyRound size={17} />
                      </button>
                    )}
                    {!isSelf && !isLastActiveDev && (
                      <button
                        type="button"
                        className="icon-btn"
                        title="Delete staff account"
                        aria-label="Delete staff account"
                        onClick={() => {
                          if (window.confirm(`Delete staff account "${m.displayName}" (${m.userId})? This removes their login permanently.`)) {
                            runAction(() => deleteStaffMember(m.id), 'Staff account deleted');
                          }
                        }}
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'Audit Log' && (
        <div className="stack-sm">
          {auditLogs.map((entry) => (
            <div key={entry.id} className="fest-card fest-card-pad">
              <div style={{ fontWeight: 700 }}>{entry.action}</div>
              <div style={{ fontSize: '0.86rem' }}>Target: {entry.targetPath}</div>
              {entry.details && <div className="muted-text" style={{ fontSize: '0.84rem' }}>{entry.details}</div>}
              <div className="muted-text" style={{ fontSize: '0.76rem' }}>
                Actor UID: {entry.actorUid} • {formatFirestoreDate(entry.timestamp)}
              </div>
            </div>
          ))}
        </div>
      )}

      {(showAddEvent || editingEvent) && (
        <EventEditorModal
          initial={editingEvent}
          venues={venuesState.data}
          onClose={() => {
            setShowAddEvent(false);
            setEditingEvent(null);
          }}
          onSave={async (ev) => {
            await runAction(() => upsertEvent(ev), 'Event saved');
            setShowAddEvent(false);
            setEditingEvent(null);
          }}
        />
      )}

      {managingEvent && (
        <PerformerScheduleManagerModal
          event={managingEvent}
          onClose={() => setManagingEvent(null)}
          onSavePerformer={(evId, p) => runAction(() => upsertPerformer(evId, p), 'Performer slot saved')}
          onDeletePerformer={(evId, pid) => runAction(() => deletePerformer(evId, pid), 'Performer slot deleted')}
          onReorderPerformers={(evId, ordered) => runAction(() => reorderPerformers(evId, ordered), 'Schedule reordered')}
        />
      )}

      {(showAddVenue || editingVenue) && (
        <VenueEditorModal
          initial={editingVenue}
          onClose={() => {
            setShowAddVenue(false);
            setEditingVenue(null);
          }}
          onSave={async (v) => {
            await runAction(() => upsertVenue(v), 'Venue saved');
            setShowAddVenue(false);
            setEditingVenue(null);
          }}
        />
      )}

      {showNoticeModal && (
        <NoticeComposerModal
          events={eventsState.data}
          onClose={() => setShowNoticeModal(false)}
          onPublish={async (n) => {
            await runAction(() => postNotice(n), 'Notice published');
            setShowNoticeModal(false);
          }}
        />
      )}

      {showContingentModal && (
        <ContingentEditorModal
          onClose={() => setShowContingentModal(false)}
          onSave={async (c) => {
            await runAction(() => upsertContingent(c), 'Contingent saved');
            setShowContingentModal(false);
          }}
        />
      )}

      {(showAddStaff || editingStaff) && (
        <StaffEditorModal
          initial={editingStaff}
          currentUid={staffSession.uid}
          activeDeveloperCount={activeDeveloperCount}
          onClose={() => {
            setShowAddStaff(false);
            setEditingStaff(null);
          }}
          onSave={async (s) => {
            await runAction(() => upsertStaffMember(s), 'Staff profile saved');
            setShowAddStaff(false);
            setEditingStaff(null);
          }}
          onCreate={async (userId, displayName, password, role) => {
            await runAction(
              () => createStaffAccount(userId, displayName, password, role),
              `Created account: ${userId}`,
            );
            setShowAddStaff(false);
            setEditingStaff(null);
          }}
        />
      )}

      {resettingStaff && (
        <ResetStaffPasswordModal
          target={resettingStaff}
          onClose={() => setResettingStaff(null)}
          onReset={async (staffId, newPassword) => {
            await runAction(
              () => resetStaffPassword(staffId, newPassword),
              `Password reset for ${resettingStaff.userId}`,
            );
            setResettingStaff(null);
          }}
        />
      )}

      {showGalleryUploadModal && (
        <GalleryDriveUploadModal
          driveUrl={driveGalleryUrl}
          onClose={() => setShowGalleryUploadModal(false)}
          onUploaded={async (payload) => {
            await runAction(() => insertGalleryImage(payload), 'Uploaded to Google Drive & added to Gallery');
          }}
        />
      )}

      {showLogoutConfirm && (
        <div className="modal-backdrop" onClick={() => setShowLogoutConfirm(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>{strings.logout_button}</h3>
            <p style={{ margin: 0 }}>{strings.logout_confirm_message}</p>
            <div className="row-between">
              <button type="button" className="btn btn-outline" onClick={() => setShowLogoutConfirm(false)}>
                {strings.cancel_button}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  signOutStaff();
                  navigate('/');
                }}
              >
                {strings.logout_button}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
