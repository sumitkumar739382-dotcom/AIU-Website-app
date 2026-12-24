import { supabase } from './supabase';
import { sampleData } from './officialContent';
import {
  mapContingentRow,
  mapEventRow,
  mapNoticeRow,
  mapVenueRow,
  translateSupabaseError,
} from './supabaseMappers';
import type {
  AppConfig,
  AuditLogEntry,
  Contingent,
  EmergencyContact,
  FestEvent,
  GalleryItem,
  Highlight,
  ImportBatchRecord,
  Notice,
  ParticipantRecord,
  Performer,
  StaffMember,
  Venue,
} from '../types/fest';

type Unsubscribe = () => void;

function subscribeTable<T>(
  table: string,
  orderBy: string,
  mapper: (row: Record<string, any>) => T,
  onData: (items: T[]) => void,
  _onError?: (msg: string) => void,
  fallback: T[] = [],
): Unsubscribe {
  if (!supabase) {
    onData(fallback);
    return () => {};
  }
  let active = true;
  const fetchAll = async () => {
    try {
      const { data, error } = await supabase!.from(table).select('*').order(orderBy, { ascending: true });
      if (!active) return;
      if (error) {
        console.error('[Supabase]', table, error);
        onData(fallback);
        return;
      }
      const mapped = (data || []).map(mapper);
      onData(mapped.length > 0 ? mapped : fallback);
    } catch (err) {
      if (!active) return;
      console.error('[Supabase]', table, err);
      onData(fallback);
    }
  };
  fetchAll();

  const channel = supabase
    .channel(`public:${table}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
      fetchAll();
    })
    .subscribe();

  return () => {
    active = false;
    supabase?.removeChannel(channel);
  };
}

export async function writeAuditLog(action: string, targetPath: string, details?: string) {
  if (!supabase) return;
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from('audit_log').insert({
    actor_id: user?.id ?? null,
    action,
    target: targetPath,
    details: details ? { note: details } : {},
  });
}

function startTimeToMinutes(time: string): number {
  const m = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const hRaw = Number(m[1]);
  const min = Number(m[2]);
  const amPm = m[3].toUpperCase();
  const h24 = amPm === 'AM' && hRaw === 12 ? 0 : amPm === 'PM' && hRaw !== 12 ? hRaw + 12 : hRaw;
  return h24 * 60 + min;
}

function reconcileEvents(remote: FestEvent[]): FestEvent[] {
  if (sampleData.events.length === 0) return remote;
  const remoteById = new Map(remote.map((e) => [e.id, e]));
  const matchedIds = new Set<string>();
  const merged = sampleData.events.map((base) => {
    const match = remoteById.get(base.id);
    if (!match) return base;
    matchedIds.add(match.id);
    return {
      ...base,
      title: match.title || base.title,
      hindiName: match.hindiName || base.hindiName || null,
      category: match.category || base.category,
      description: match.description || base.description,
      rules: match.rules || base.rules,
      judgingCriteria: match.judgingCriteria || base.judgingCriteria,
      day: match.day > 0 ? match.day : base.day,
      startTime: match.startTime || base.startTime,
      durationMin: match.durationMin > 0 ? match.durationMin : base.durationMin,
      venueId: match.venueId || base.venueId,
      maxParticipants: match.maxParticipants || base.maxParticipants || 0,
      maxAccompanists: match.maxAccompanists || base.maxAccompanists || 0,
      maxTotal: match.maxTotal || base.maxTotal || 0,
      minMinutes: match.minMinutes ?? base.minMinutes ?? null,
      maxMinutes: match.maxMinutes ?? base.maxMinutes ?? null,
      setupMinutes: match.setupMinutes ?? base.setupMinutes ?? null,
      entriesPerUniversity: match.entriesPerUniversity || base.entriesPerUniversity || 1,
      coordinatorName: match.coordinatorName || base.coordinatorName,
      coordinatorPhone: '',
    };
  });
  const extras = remote.filter((e) => !matchedIds.has(e.id));
  return [...merged, ...extras];
}

function reconcileVenues(remote: Venue[]): Venue[] {
  if (sampleData.venues.length === 0) return remote;
  const remoteById = new Map(remote.map((v) => [v.id, v]));
  const matchedIds = new Set<string>();
  const merged = sampleData.venues.map((base) => {
    const match = remoteById.get(base.id);
    if (!match) return base;
    matchedIds.add(match.id);
    return {
      ...base,
      name: match.name || base.name,
      description: match.description || base.description,
      capacity: match.capacity > 0 ? match.capacity : base.capacity,
      facilities: match.facilities.length > 0 ? match.facilities : base.facilities,
      liveStatus: match.liveStatus || base.liveStatus,
      coordinatorName: match.coordinatorName || base.coordinatorName || '',
      mapsUrl: match.mapsUrl || base.mapsUrl,
      howToReach: match.howToReach || base.howToReach,
      directions: match.directions.length > 0 ? match.directions : base.directions,
    };
  });
  const extras = remote.filter((v) => !matchedIds.has(v.id));
  return [...merged, ...extras];
}

export function observeEvents(onData: (events: FestEvent[]) => void, onError: (msg: string) => void): Unsubscribe {
  const indexMap = new Map(sampleData.events.map((e, i) => [e.id, i]));
  const sortEvents = (items: FestEvent[]) =>
    [...items].sort((a, b) => {
      const da = a.day > 0 ? a.day : 999;
      const db = b.day > 0 ? b.day : 999;
      if (da !== db) return da - db;
      const ta = startTimeToMinutes(a.startTime);
      const tb = startTimeToMinutes(b.startTime);
      if (ta !== tb) return ta - tb;
      return (indexMap.get(a.id) ?? 999) - (indexMap.get(b.id) ?? 999);
    });
  return subscribeTable(
    'events',
    'id',
    mapEventRow,
    (items) => onData(sortEvents(reconcileEvents(items))),
    onError,
    sampleData.events,
  );
}

export function observePerformers(
  eventId: string,
  onData: (items: Performer[]) => void,
  onError?: (msg: string) => void,
): Unsubscribe {
  if (!supabase) {
    onData([]);
    return () => {};
  }
  let active = true;
  const fetchAll = async () => {
    const { data, error } = await supabase!
      .from('performances')
      .select('*')
      .eq('event_id', eventId)
      .order('position', { ascending: true });
    if (!active) return;
    if (error) {
      console.error('[Supabase]', 'performances', error);
      onError?.(`${translateSupabaseError(error)} (${error.message || error.code || 'unknown'})`);
      return;
    }
    onData(
      (data || []).map((r: any) => ({
        id: String(r.id),
        eventId: String(r.event_id),
        name: String(r.university_name || ''),
        university: String(r.university_name || ''),
        order: Number(r.position || 0),
        status: (r.status || 'upcoming') as Performer['status'],
        startTime: r.start_time ? String(r.start_time) : '',
        endTime: r.end_time ? String(r.end_time) : '',
        notes: r.notes ? String(r.notes) : '',
      })),
    );
  };
  fetchAll();
  const channel = supabase
    .channel(`public:performances:${eventId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'performances', filter: `event_id=eq.${eventId}` }, () => {
      fetchAll();
    })
    .subscribe();
  return () => {
    active = false;
    supabase?.removeChannel(channel);
  };
}

export function observeVenues(onData: (venues: Venue[]) => void, onError: (msg: string) => void): Unsubscribe {
  return subscribeTable(
    'venues',
    'name',
    mapVenueRow,
    (items) => onData(reconcileVenues(items).sort((a, b) => a.name.localeCompare(b.name))),
    onError,
    sampleData.venues,
  );
}

export function observeNotices(onData: (notices: Notice[]) => void, onError: (msg: string) => void): Unsubscribe {
  return subscribeTable('notices', 'created_at', mapNoticeRow, onData, onError, sampleData.notices);
}

export function observeContingents(onData: (items: Contingent[]) => void, onError: (msg: string) => void): Unsubscribe {
  return subscribeTable('contingents', 'position', mapContingentRow, onData, onError);
}

export function observeEmergencyContacts(
  onData: (items: EmergencyContact[]) => void,
  onError: (msg: string) => void,
): Unsubscribe {
  return subscribeTable(
    'festival_contacts',
    'position',
    (r) => ({ id: String(r.id), label: String(r.label || ''), phone: String(r.phone || ''), order: Number(r.position || 0) }),
    (items) => {
      const seen = new Set(items.map((c) => `${c.label.toLowerCase()}|${c.phone.replace(/[^0-9+]/g, '')}`));
      const extras = sampleData.emergencyContacts.filter(
        (c) => !seen.has(`${c.label.toLowerCase()}|${c.phone.replace(/[^0-9+]/g, '')}`),
      );
      onData([...items, ...extras].sort((a, b) => a.order - b.order));
    },
    onError,
    sampleData.emergencyContacts,
  );
}

export function observeHighlights(onData: (items: Highlight[]) => void, onError: (msg: string) => void): Unsubscribe {
  return subscribeTable(
    'highlights',
    'position',
    (r) => ({
      id: String(r.id),
      title: String(r.title || ''),
      subtitle: String(r.subtitle || ''),
      eventId: String(r.event_id || ''),
      order: Number(r.position || 0),
    }),
    onData,
    onError,
  );
}

export function observeGallery(onData: (items: GalleryItem[]) => void, onError: (msg: string) => void): Unsubscribe {
  return subscribeTable(
    'gallery_images',
    'position',
    (r) => ({
      id: String(r.id),
      title: String(r.caption || ''),
      caption: String(r.caption || ''),
      day: Number(r.day || 1),
      imageKey: String(r.image_url || ''),
      order: Number(r.position || 0),
      featured: Boolean(r.featured) || String(r.storage_path || '').startsWith('gdrive:featured:'),
    }),
    onData,
    onError,
  );
}

export function observeDriveGalleryUrl(onData: (url: string) => void): Unsubscribe {
  const envDefault = String(import.meta.env.VITE_GDRIVE_UPLOAD_URL || '').trim();
  if (!supabase) {
    onData(envDefault);
    return () => {};
  }
  let active = true;
  const fetchCfg = async () => {
    const { data } = await supabase!.from('app_config').select('*').eq('key', 'gallery_drive').maybeSingle();
    if (!active) return;
    const val = (data?.value as Record<string, any>) || {};
    onData(String(val.webAppUrl || envDefault || '').trim());
  };
  void fetchCfg();
  const channel = supabase
    .channel('realtime:app_config:gallery_drive')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_config' }, () => {
      void fetchCfg();
    })
    .subscribe();
  return () => {
    active = false;
    void supabase?.removeChannel(channel);
  };
}

export async function saveDriveGalleryUrl(webAppUrl: string): Promise<void> {
  if (!supabase) throw new Error('Cloud database unavailable.');
  const cleanUrl = webAppUrl.trim();
  const { error } = await supabase
    .from('app_config')
    .upsert({ key: 'gallery_drive', value: { webAppUrl: cleanUrl } }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
  await writeAuditLog('UPDATE_DRIVE_GALLERY_URL', 'app_config/gallery_drive', cleanUrl ? 'Configured Drive URL' : 'Cleared Drive URL');
}

export async function insertGalleryImage(item: {
  storagePath: string;
  imageUrl: string;
  day: number;
  caption: string;
  position?: number;
}): Promise<void> {
  if (!supabase) throw new Error('Cloud database unavailable.');
  const { error } = await supabase.from('gallery_images').insert({
    storage_path: item.storagePath,
    image_url: item.imageUrl,
    day: Math.min(5, Math.max(1, item.day)),
    caption: item.caption.trim() || null,
    position: item.position ?? 0,
  });
  if (error) throw new Error(error.message);
  await writeAuditLog('ADD_GALLERY_IMAGE', 'gallery_images', item.caption || item.imageUrl);
}

export async function deleteGalleryImage(id: string): Promise<void> {
  if (!supabase) throw new Error('Cloud database unavailable.');
  const { error } = await supabase.from('gallery_images').delete().eq('id', id);
  if (error) throw new Error(error.message);
  await writeAuditLog('DELETE_GALLERY_IMAGE', `gallery_images/${id}`);
}

export function observeAppConfig(onData: (cfg: AppConfig) => void): Unsubscribe {
  if (!supabase) {
    onData({ id: 'maintenance', maintenanceMode: false, bannerMessage: '', minSupportedVersionCode: 1, updatedBy: '' });
    return () => {};
  }
  let active = true;
  const fetchCfg = async () => {
    const { data } = await supabase!.from('app_config').select('*').eq('key', 'maintenance').maybeSingle();
    if (!active) return;
    const val = (data?.value as Record<string, any>) || {};
    onData({
      id: 'maintenance',
      maintenanceMode: Boolean(val.maintenanceMode),
      bannerMessage: String(val.bannerMessage || ''),
      minSupportedVersionCode: Number(val.minSupportedVersionCode || 1),
      updatedBy: String(val.updatedBy || ''),
    });
  };
  fetchCfg();
  const channel = supabase
    .channel('public:app_config')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_config' }, () => fetchCfg())
    .subscribe();
  return () => {
    active = false;
    supabase?.removeChannel(channel);
  };
}

export function observeStaffMember(uid: string, onData: (member: StaffMember | null) => void): Unsubscribe {
  if (!supabase || !uid) {
    onData(null);
    return () => {};
  }
  let active = true;
  supabase
    .from('staff')
    .select('*')
    .eq('id', uid)
    .maybeSingle()
    .then(({ data }) => {
      if (!active) return;
      if (!data) {
        onData(null);
        return;
      }
      onData({
        id: String(data.id),
        userId: String(data.user_id),
        displayName: String(data.display_name),
        email: '',
        role: String(data.role) as StaffMember['role'],
        disabled: Boolean(data.disabled),
        mustChangePassword: Boolean(data.must_change_password),
        createdBy: String(data.created_by || ''),
        createdAt: data.created_at ? new Date(data.created_at) : null,
        lastLoginAt: data.last_login_at ? new Date(data.last_login_at) : null,
      });
    });
  return () => {
    active = false;
  };
}

export function observeAllStaff(onData: (items: StaffMember[]) => void): Unsubscribe {
  return subscribeTable(
    'staff',
    'created_at',
    (d) => ({
      id: String(d.id),
      userId: String(d.user_id),
      displayName: String(d.display_name),
      email: '',
      role: String(d.role) as StaffMember['role'],
      disabled: Boolean(d.disabled),
      mustChangePassword: Boolean(d.must_change_password),
      createdBy: String(d.created_by || ''),
      createdAt: d.created_at ? new Date(d.created_at) : null,
      lastLoginAt: d.last_login_at ? new Date(d.last_login_at) : null,
    }),
    onData,
  );
}

export function observeAuditLogs(onData: (items: AuditLogEntry[]) => void): Unsubscribe {
  return subscribeTable(
    'audit_log',
    'created_at',
    (d) => ({
      id: String(d.id),
      actorUid: String(d.actor_id || ''),
      actorRole: '',
      action: String(d.action || ''),
      targetPath: String(d.target || ''),
      details: d.details ? JSON.stringify(d.details) : '',
      timestamp: d.created_at ? new Date(d.created_at) : null,
    }),
    onData,
  );
}

export function observeParticipants(onData: (items: ParticipantRecord[]) => void): Unsubscribe {
  onData([]);
  return () => {};
}

export function observeImportBatches(onData: (items: ImportBatchRecord[]) => void): Unsubscribe {
  return subscribeTable(
    'imports',
    'created_at',
    (d) => ({
      id: String(d.id),
      importType: (d.import_type || 'universities') as ImportBatchRecord['importType'],
      fileName: String(d.file_name || ''),
      createdCount: Number(d.created_count || 0),
      updatedCount: 0,
      skippedCount: 0,
      targetDocPaths: [],
      createdParticipantIds: [],
      createdContingentIds: [],
      createdEventIds: [],
      createdPerformerPaths: [],
      createdBy: String(d.created_by || ''),
      createdAt: d.created_at ? new Date(d.created_at) : null,
    }),
    onData,
  );
}

export async function recordStaffLoginTimestamp(uid: string) {
  if (!supabase) return;
  await supabase.from('staff').update({ last_login_at: new Date().toISOString() }).eq('id', uid);
}

export async function completeInitialPasswordChange(uid: string) {
  if (!supabase) return;
  await supabase.from('staff').update({ must_change_password: false }).eq('id', uid);
}

export async function upsertEvent(event: FestEvent) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('events').upsert({
    id: event.id,
    title: event.title,
    hindi_name: event.hindiName || null,
    category: event.category,
    description: event.description || null,
    rules: event.rules || null,
    judging_criteria: event.judgingCriteria || null,
    max_participants: event.maxParticipants || null,
    max_accompanists: event.maxAccompanists || null,
    max_total: event.maxTotal || null,
    min_minutes: event.minMinutes || null,
    max_minutes: event.maxMinutes || null,
    setup_minutes: event.setupMinutes || null,
    entries_per_university: event.entriesPerUniversity || null,
    venue_coordinator_name: event.coordinatorName.trim() || null,
    venue_coordinator_phone: event.coordinatorPhone.trim() || null,
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function deleteEvent(eventId: string) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('events').delete().eq('id', eventId);
  if (error) throw new Error(translateSupabaseError(error));
}

export async function upsertPerformer(eventId: string, performer: Performer) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('performances').upsert({
    id: performer.id || undefined,
    event_id: eventId,
    university_name: performer.university || performer.name,
    position: performer.order,
    status: performer.status,
    notes: performer.notes || null,
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function deletePerformer(_eventId: string, performerId: string) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('performances').delete().eq('id', performerId);
  if (error) throw new Error(translateSupabaseError(error));
}

export async function reorderPerformers(eventId: string, ordered: Performer[]) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.rpc('reorder_performances', {
    p_event_id: eventId,
    p_ids: ordered.map((p) => p.id),
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function upsertVenue(venue: Venue) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('venues').upsert({
    id: venue.id,
    name: venue.name,
    description: venue.description || null,
    capacity: venue.capacity || null,
    facilities: venue.facilities,
    live_status: venue.liveStatus,
    coordinator_name: venue.coordinatorName?.trim() || null,
    maps_url: venue.mapsUrl || null,
    how_to_reach: venue.howToReach || null,
    directions: venue.directions,
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function postNotice(notice: Notice) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('notices').insert({
    title: notice.title,
    body: notice.body,
    type: notice.type,
    event_id: notice.eventId || null,
    pinned: notice.pinned,
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function deleteNotice(noticeId: string) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('notices').delete().eq('id', noticeId);
  if (error) throw new Error(translateSupabaseError(error));
}

export async function upsertContingent(contingent: Contingent) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('contingents').upsert({
    id: contingent.id,
    university_name: contingent.universityName,
    professor_name: contingent.contactPerson || null,
    state: contingent.state || null,
    position: 0,
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function deleteContingent(contingentId: string) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('contingents').delete().eq('id', contingentId);
  if (error) throw new Error(translateSupabaseError(error));
}

export async function createStaffAccount(
  userId: string,
  displayName: string,
  password: string,
  role: StaffMember['role'],
) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.rpc('create_staff_account', {
    p_user_id: userId,
    p_display_name: displayName,
    p_password: password,
    p_role: role,
  });
  if (error) throw new Error(error.message || translateSupabaseError(error));
}

export async function upsertStaffMember(staff: StaffMember) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('staff').upsert({
    id: staff.id,
    user_id: staff.userId,
    display_name: staff.displayName,
    role: staff.role,
    disabled: staff.disabled,
    must_change_password: staff.mustChangePassword,
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function resetStaffPassword(staffId: string, newPassword: string) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.rpc('reset_staff_password', {
    p_staff_id: staffId,
    p_new_password: newPassword,
  });
  if (error) throw new Error(error.message || translateSupabaseError(error));
}

export async function deleteStaffMember(staffId: string) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.rpc('delete_staff_account', {
    p_staff_id: staffId,
  });
  if (error) throw new Error(error.message || translateSupabaseError(error));
}

export async function updateAppConfig(maintenanceMode: boolean, bannerMessage: string, minSupportedVersionCode: number) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('app_config').upsert({
    key: 'maintenance',
    value: { maintenanceMode, bannerMessage, minSupportedVersionCode },
  });
  if (error) throw new Error(translateSupabaseError(error));
}

export async function seedSampleDataToCloud() {
  throw new Error('Seeding is managed via supabase/seed.sql');
}

export async function commitRegistrationImport(..._args: any[]): Promise<void> {
  throw new Error('Registration import is disabled');
}

export async function commitScheduleImport(..._args: any[]): Promise<void> {
  throw new Error('Use Supabase schedule import');
}

export async function undoImportBatch(_batchRecord: ImportBatchRecord): Promise<void> {
  throw new Error('Undo import is not supported');
}
