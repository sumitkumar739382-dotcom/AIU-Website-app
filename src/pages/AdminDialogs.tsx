import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit2, Plus, Trash2 } from 'lucide-react';
import { observePerformers } from '../lib/festRepository';
import { getRoleDisplayName, isSuperAdminRole, type Contingent, type FestEvent, type Notice, type Performer, type StaffMember, type Venue } from '../types/fest';

export const EventEditorModal: React.FC<{
  initial: FestEvent | null;
  venues: Venue[];
  onClose: () => void;
  onSave: (ev: FestEvent) => Promise<void>;
}> = ({ initial, venues, onClose, onSave }) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [category, setCategory] = useState(initial?.category || 'Music');
  const [day, setDay] = useState(String(initial?.day || 1));
  const [startTime, setStartTime] = useState(initial?.startTime || '10:00 AM');
  const [durationMin, setDurationMin] = useState(String(initial?.durationMin || 90));
  const [venueId, setVenueId] = useState(initial?.venueId || venues[0]?.id || '');
  const [rules, setRules] = useState(initial?.rules || '');
  const [judgingCriteria, setJudgingCriteria] = useState(initial?.judgingCriteria || '');
  const [coordinatorName, setCoordinatorName] = useState(initial?.coordinatorName || '');
  const [coordinatorPhone, setCoordinatorPhone] = useState(initial?.coordinatorPhone || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...(initial || { id: '' }),
        title: title.trim(),
        description: description.trim(),
        category,
        day: Math.min(10, Math.max(1, Number.parseInt(day, 10) || 1)),
        startTime: startTime.trim(),
        durationMin: Math.min(600, Math.max(10, Number.parseInt(durationMin, 10) || 60)),
        venueId: venueId.trim(),
        rules: rules.trim(),
        judgingCriteria: judgingCriteria.trim() || 'Standard AIU rubric',
        coordinatorName: coordinatorName.trim() || '',
        coordinatorPhone: coordinatorPhone.trim() || '',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3 style={{ margin: 0 }}>{initial ? 'Edit Event' : 'Add Event'}</h3>
        <div>
          <label className="field-label">Title *</label>
          <input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">About this event</label>
          <textarea className="textarea-field" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="field-label">Category</label>
          <div className="chip-row">
            {['Music', 'Dance', 'Theatre', 'Literary', 'Fine Arts'].map((c) => (
              <button key={c} type="button" className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="grid-2">
          <div>
            <label className="field-label">Day (1-10)</label>
            <input className="input-field" type="number" min={1} max={10} value={day} onChange={(e) => setDay(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Duration (mins)</label>
            <input className="input-field" type="number" min={10} max={600} value={durationMin} onChange={(e) => setDurationMin(e.target.value)} />
          </div>
        </div>
        <div className="grid-2">
          <div>
            <label className="field-label">Start Time</label>
            <input className="input-field" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Venue ID *</label>
            <input className="input-field" value={venueId} onChange={(e) => setVenueId(e.target.value)} list="venue-id-list" required />
            <datalist id="venue-id-list">
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </datalist>
          </div>
        </div>
        <div>
          <label className="field-label">Rules *</label>
          <textarea className="textarea-field" rows={3} value={rules} onChange={(e) => setRules(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Judging Criteria</label>
          <textarea className="textarea-field" rows={2} value={judgingCriteria} onChange={(e) => setJudgingCriteria(e.target.value)} />
        </div>
        <div className="grid-2">
          <div>
            <label className="field-label">Coordinator Name</label>
            <input className="input-field" value={coordinatorName} onChange={(e) => setCoordinatorName(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Coordinator Phone</label>
            <input className="input-field" value={coordinatorPhone} onChange={(e) => setCoordinatorPhone(e.target.value)} />
          </div>
        </div>
        <div className="row-between">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving || !title.trim() || !venueId.trim() || !rules.trim()}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const PerformerScheduleManagerModal: React.FC<{
  event: FestEvent;
  onClose: () => void;
  onSavePerformer: (eventId: string, p: Performer) => Promise<void>;
  onDeletePerformer: (eventId: string, pid: string) => Promise<void>;
  onReorderPerformers: (eventId: string, ordered: Performer[]) => Promise<void>;
}> = ({ event, onClose, onSavePerformer, onDeletePerformer, onReorderPerformers }) => {
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [editing, setEditing] = useState<Performer | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [orderText, setOrderText] = useState('1');
  const [name, setName] = useState('');
  const [university, setUniversity] = useState('');
  const [startTime, setStartTime] = useState('10:00 AM');
  const [endTime, setEndTime] = useState('10:15 AM');
  const [status, setStatus] = useState<Performer['status']>('upcoming');

  useEffect(() => observePerformers(event.id, setPerformers), [event.id]);

  const openEditor = (p: Performer | null) => {
    setEditing(p);
    setShowAdd(p === null);
    setOrderText(String(p?.order ?? performers.length + 1));
    setName(p?.name || '');
    setUniversity(p?.university || '');
    setStartTime(p?.startTime || '10:00 AM');
    setEndTime(p?.endTime || '10:15 AM');
    setStatus(p?.status || 'upcoming');
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSavePerformer(event.id, {
      id: editing?.id || '',
      order: Math.max(1, Number.parseInt(orderText, 10) || performers.length + 1),
      name: name.trim(),
      university: university.trim(),
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      status,
      notes: editing?.notes,
    });
    setShowAdd(false);
    setEditing(null);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: 0 }}>Program Schedule • {event.title}</h3>

        {!showAdd && !editing ? (
          <>
            <button type="button" className="btn btn-outline btn-full" onClick={() => openEditor(null)}>
              <Plus size={16} />
              Add Performer / Team Slot
            </button>
            {performers.length === 0 ? (
              <p className="muted-text" style={{ margin: 0 }}>No performer slots yet. Add one above to build the schedule.</p>
            ) : (
              <div className="stack-sm">
                {performers.map((p, idx) => (
                  <div key={p.id} className="fest-card fest-card-muted fest-card-pad stack-sm">
                    <div className="row-between">
                      <div>
                        <div style={{ fontWeight: 700 }}>#{p.order} • {p.name}</div>
                        <div className="muted-text" style={{ fontSize: '0.82rem' }}>
                          {p.university} • {p.startTime}–{p.endTime}
                        </div>
                      </div>
                      <div className="row-center" style={{ gap: 2 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...performers];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx - 1, 0, moved);
                            onReorderPerformers(event.id, next);
                          }}
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === performers.length - 1}
                          onClick={() => {
                            const next = [...performers];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx + 1, 0, moved);
                            onReorderPerformers(event.id, next);
                          }}
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button type="button" className="icon-btn" onClick={() => openEditor(p)}>
                          <Edit2 size={16} />
                        </button>
                        <button type="button" className="icon-btn" onClick={() => onDeletePerformer(event.id, p.id)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="chip-row">
                      {(['upcoming', 'live', 'done'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`chip ${p.status === s ? 'active' : ''}`}
                          onClick={() => onSavePerformer(event.id, { ...p, status: s })}
                        >
                          {s === 'live' ? 'Performing now' : s === 'done' ? 'Done' : 'Upcoming'}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Done
            </button>
          </>
        ) : (
          <form onSubmit={handleSaveSlot} className="stack-sm">
            <div className="grid-2">
              <div>
                <label className="field-label">Order #</label>
                <input className="input-field" type="number" min={1} value={orderText} onChange={(e) => setOrderText(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Status</label>
                <select className="select-field" value={status} onChange={(e) => setStatus(e.target.value as Performer['status'])}>
                  <option value="upcoming">Upcoming</option>
                  <option value="live">Performing now</option>
                  <option value="done">Done</option>
                </select>
              </div>
            </div>
            <div>
              <label className="field-label">Performer / Team Name *</label>
              <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="field-label">University *</label>
              <input className="input-field" value={university} onChange={(e) => setUniversity(e.target.value)} required />
            </div>
            <div className="grid-2">
              <div>
                <label className="field-label">Start Time</label>
                <input className="input-field" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
              <div>
                <label className="field-label">End Time</label>
                <input className="input-field" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
            </div>
            <div className="row-between">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setShowAdd(false);
                  setEditing(null);
                }}
              >
                Back
              </button>
              <button type="submit" className="btn btn-primary" disabled={!name.trim() || !university.trim()}>
                Save Slot
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const VenueEditorModal: React.FC<{
  initial: Venue | null;
  onClose: () => void;
  onSave: (venue: Venue) => Promise<void>;
}> = ({ initial, onClose, onSave }) => {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [capacity, setCapacity] = useState(String(initial?.capacity || 500));
  const [liveStatus, setLiveStatus] = useState(initial?.liveStatus || 'Open');
  const [coordinatorName, setCoordinatorName] = useState(initial?.coordinatorName || '');
  const [lat, setLat] = useState(String(initial?.lat || 25.2677));
  const [lng, setLng] = useState(String(initial?.lng || 82.9913));
  const [howToReach, setHowToReach] = useState(initial?.howToReach || '');
  const [mapX] = useState(initial?.mapX ?? 0.5);
  const [mapY] = useState(initial?.mapY ?? 0.5);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...(initial || { id: '', facilities: [], directions: [] }),
        name: name.trim(),
        description: description.trim() || 'Kashi Yuva Mahotsav Campus Venue at BHU',
        capacity: Math.max(10, Number.parseInt(capacity, 10) || 200),
        liveStatus,
        coordinatorName: coordinatorName.trim(),
        lat: Number.parseFloat(lat) || 25.2677,
        lng: Number.parseFloat(lng) || 82.9913,
        howToReach: howToReach.trim(),
        mapX,
        mapY,
        hasCoordinates: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3 style={{ margin: 0 }}>{initial ? 'Edit Venue & Pin' : 'Add Venue & Pin'}</h3>
        <div>
          <label className="field-label">Venue Name *</label>
          <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Description</label>
          <textarea className="textarea-field" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="field-label">Venue Coordinator Name</label>
          <input className="input-field" value={coordinatorName} onChange={(e) => setCoordinatorName(e.target.value)} />
        </div>
        <div className="grid-2">
          <div>
            <label className="field-label">Capacity</label>
            <input className="input-field" type="number" min={10} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Live Status</label>
            <select className="select-field" value={liveStatus} onChange={(e) => setLiveStatus(e.target.value)}>
              {['Open', 'In Progress', 'Crowded', 'Closed'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid-2">
          <div>
            <label className="field-label">Latitude</label>
            <input className="input-field" value={lat} onChange={(e) => setLat(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Longitude</label>
            <input className="input-field" value={lng} onChange={(e) => setLng(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="field-label">How to reach</label>
          <textarea className="textarea-field" rows={2} value={howToReach} onChange={(e) => setHowToReach(e.target.value)} />
        </div>
        <div className="row-between">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !name.trim()}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const NoticeComposerModal: React.FC<{
  events: FestEvent[];
  onClose: () => void;
  onPublish: (notice: Notice) => Promise<void>;
}> = ({ events, onClose, onPublish }) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<Notice['type']>('general');
  const [eventId, setEventId] = useState(events[0]?.id || '');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onPublish({
        id: '',
        title: title.trim(),
        body: body.trim(),
        type,
        eventId: type === 'event' && eventId ? eventId : null,
        createdBy: '',
        pinned,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3 style={{ margin: 0 }}>Publish Notice / Alert</h3>
        <div>
          <label className="field-label">Title *</label>
          <input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} />
        </div>
        <div>
          <label className="field-label">Message Body *</label>
          <textarea className="textarea-field" rows={3} value={body} onChange={(e) => setBody(e.target.value)} required minLength={2} />
        </div>
        <div>
          <label className="field-label">Notice Type</label>
          <div className="chip-row">
            {(['general', 'event', 'alert'] as const).map((t) => (
              <button key={t} type="button" className={`chip ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
                {t.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {type === 'event' && (
          <div>
            <label className="field-label">Linked Event</label>
            <select className="select-field" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </div>
        )}
        <label className="row-center" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          <span>Pin to top of Notice Board</span>
        </label>
        <div className="row-between">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || title.trim().length < 2 || body.trim().length < 2}>
            {saving ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const ContingentEditorModal: React.FC<{
  onClose: () => void;
  onSave: (c: Contingent) => Promise<void>;
}> = ({ onClose, onSave }) => {
  const [universityName, setUniversityName] = useState('');
  const [state, setState] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ id: '', universityName: universityName.trim(), state: state.trim(), contactPerson: contactPerson.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3 style={{ margin: 0 }}>Add Contingent</h3>
        <div>
          <label className="field-label">University Name *</label>
          <input className="input-field" value={universityName} onChange={(e) => setUniversityName(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">State *</label>
          <input className="input-field" value={state} onChange={(e) => setState(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Contact Person & Phone *</label>
          <input className="input-field" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} required />
        </div>
        <div className="row-between">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !universityName.trim() || !state.trim() || !contactPerson.trim()}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const StaffEditorModal: React.FC<{
  initial: StaffMember | null;
  currentUid: string;
  activeDeveloperCount: number;
  onClose: () => void;
  onSave: (s: StaffMember) => Promise<void>;
  onCreate?: (userId: string, displayName: string, password: string, role: StaffMember['role']) => Promise<void>;
}> = ({ initial, currentUid, activeDeveloperCount, onClose, onSave, onCreate }) => {
  const [uid] = useState(initial?.id || '');
  const [userId, setUserId] = useState(initial?.userId || '');
  const [displayName, setDisplayName] = useState(initial?.displayName || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffMember['role']>(initial?.role || 'organiser');
  const [disabled, setDisabled] = useState(initial?.disabled || false);
  const [saving, setSaving] = useState(false);

  const isSelf = initial !== null && initial.id === currentUid;
  const isOnlyActiveDev = initial !== null && isSuperAdminRole(initial.role) && !initial.disabled && activeDeveloperCount <= 1;
  const invalidSelf = isSelf && (!isSuperAdminRole(role) || disabled);
  const invalidLastDev = isOnlyActiveDev && (!isSuperAdminRole(role) || disabled);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const normId = userId.trim().toLowerCase().split('@')[0];
    try {
      if (!initial && onCreate) {
        await onCreate(normId, displayName.trim(), password, role);
      } else {
        await onSave({
          ...(initial || { id: uid.trim(), createdBy: currentUid, mustChangePassword: true }),
          id: initial?.id || uid.trim(),
          userId: normId,
          displayName: displayName.trim(),
          email: `${normId}@aiuBHU.internal`,
          role,
          disabled,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3 style={{ margin: 0 }}>{initial ? 'Edit Staff Role & Status' : 'Create Fellow Admin / Staff Account'}</h3>
        <div>
          <label className="field-label">Username (Staff User ID) *</label>
          <input className="input-field" value={userId} onChange={(e) => setUserId(e.target.value.toLowerCase())} disabled={initial !== null} required />
          <div className="muted-text" style={{ fontSize: '0.76rem', marginTop: 3 }}>
            {userId.trim().toLowerCase().split('@')[0] || 'user'}@aiuBHU.internal
          </div>
        </div>
        {!initial && (
          <div>
            <label className="field-label">Password (min 12 chars, letters &amp; digits) *</label>
            <input
              type="password"
              className="input-field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={12}
              required
            />
          </div>
        )}
        <div>
          <label className="field-label">Display Name *</label>
          <input className="input-field" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Role (enforced in Supabase)</label>
          <div className="chip-row">
            {(['official', 'organiser', 'super_admin', 'developer'] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`chip ${role === r ? 'active' : ''}`}
                disabled={isSelf || (isOnlyActiveDev && !isSuperAdminRole(r))}
                onClick={() => setRole(r)}
              >
                {r === 'developer' ? 'Super Admin (Dev)' : getRoleDisplayName(r)}
              </button>
            ))}
          </div>
        </div>
        <label className="row-center" style={{ cursor: isSelf || isOnlyActiveDev ? 'not-allowed' : 'pointer' }}>
          <input
            type="checkbox"
            checked={disabled}
            disabled={isSelf || isOnlyActiveDev}
            onChange={(e) => setDisabled(e.target.checked)}
          />
          <span>Account Disabled</span>
        </label>
        {isSelf && (
          <div style={{ color: 'var(--alert-crimson)', fontSize: '0.82rem' }}>
            You cannot demote or disable your own super admin account.
          </div>
        )}
        {!isSelf && isOnlyActiveDev && (
          <div style={{ color: 'var(--alert-crimson)', fontSize: '0.82rem' }}>
            Last active super admin cannot be demoted or disabled.
          </div>
        )}
        <div className="row-between">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={
              saving ||
              userId.trim().length < 2 ||
              displayName.trim().length < 2 ||
              (!initial &&
                (onCreate
                  ? password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)
                  : !uid.trim())) ||
              invalidSelf ||
              invalidLastDev
            }
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const ResetStaffPasswordModal: React.FC<{
  target: StaffMember;
  onClose: () => void;
  onReset: (staffId: string, newPassword: string) => Promise<void>;
}> = ({ target, onClose, onReset }) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const validPassword = newPassword.length >= 12 && /[A-Za-z]/.test(newPassword) && /[0-9]/.test(newPassword);
  const tooShort = newPassword.length > 0 && !validPassword;
  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const canSubmit = !saving && validPassword && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      await onReset(target.id, newPassword);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3 style={{ margin: 0 }}>Reset Admin Password</h3>
        <div className="muted-text" style={{ fontSize: '0.86rem' }}>
          Account: <strong>{target.displayName}</strong> ({target.userId})
        </div>
        <div>
          <label className="field-label">New Temporary Password (min 12 chars, letters &amp; digits) *</label>
          <input
            type="password"
            className="input-field"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={12}
            required
          />
          {tooShort && (
            <div style={{ color: 'var(--alert-crimson)', fontSize: '0.78rem', marginTop: 3 }}>
              Password must be at least 12 characters and include at least one letter and one digit.
            </div>
          )}
        </div>
        <div>
          <label className="field-label">Confirm Password *</label>
          <input
            type="password"
            className="input-field"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={12}
            required
          />
          {mismatch && (
            <div style={{ color: 'var(--alert-crimson)', fontSize: '0.78rem', marginTop: 3 }}>
              Passwords do not match.
            </div>
          )}
        </div>
        <div className="muted-text" style={{ fontSize: '0.8rem' }}>
          Existing sessions for this user will be signed out and they will be prompted to set a new password on next login.
        </div>
        <div className="row-between">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {saving ? 'Resetting…' : 'Reset Password'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const GalleryDriveUploadModal: React.FC<{
  driveUrl: string;
  onClose: () => void;
  onUploaded: (payload: {
    storagePath: string;
    imageUrl: string;
    day: number;
    caption: string;
  }) => Promise<void>;
}> = ({ driveUrl, onClose, onUploaded }) => {
  const [file, setFile] = useState<File | null>(null);
  const [day, setDay] = useState<number>(1);
  const [caption, setCaption] = useState('');
  const [featured, setFeatured] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const { uploadImageToGoogleDrive } = await import('../lib/googleDriveGallery');
      const result = await uploadImageToGoogleDrive(driveUrl, file, {
        day,
        caption: caption.trim() || file.name.replace(/\.[^.]+$/, ''),
        featured,
      });
      await onUploaded({
        storagePath: `${result.featured ? 'gdrive:featured:' : 'gdrive:'}${result.fileId}`,
        imageUrl: result.imageUrl,
        day: result.day,
        caption: result.caption,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3 style={{ margin: 0 }}>Upload Image to Google Drive</h3>
        {!driveUrl.trim() && (
          <div style={{ color: 'var(--alert-crimson)', fontSize: '0.84rem' }}>
            Google Drive Web App URL is not set yet. Configure it in Admin → Gallery first.
          </div>
        )}
        <div>
          <label className="field-label">Select Image *</label>
          <input
            type="file"
            accept="image/*"
            className="input-field"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
          />
        </div>
        <div>
          <label className="field-label">Festival Day *</label>
          <select
            className="input-field"
            value={day}
            onChange={(e) => setDay(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5].map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label">Title / Caption</label>
          <input
            className="input-field"
            placeholder="e.g. Folk Dance Performance at Swatantrata Bhawan"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>
        <label className="row-center" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
          />
          <span>Show in Home Gallery Carousel</span>
        </label>
        {error && (
          <div style={{ color: 'var(--alert-crimson)', fontSize: '0.84rem' }}>{error}</div>
        )}
        <div className="row-between">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={uploading || !file || !driveUrl.trim()}
          >
            {uploading ? 'Uploading to Drive…' : 'Upload to Google Drive'}
          </button>
        </div>
      </form>
    </div>
  );
};
