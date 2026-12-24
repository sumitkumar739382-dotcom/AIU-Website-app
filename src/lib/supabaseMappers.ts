import type { Contingent, FestEvent, Notice, Venue } from '../types/fest';
import { sampleData } from './officialContent';

const bundledVenuesById = new Map(sampleData.venues.map((v) => [v.id, v]));
const bundledEventsById = new Map(sampleData.events.map((e) => [e.id, e]));

export function mapVenueRow(row: Record<string, any>): Venue {
  const id = String(row.id || '');
  const bundled = bundledVenuesById.get(id);
  return {
    id,
    name: String(row.name || bundled?.name || ''),
    description: String(row.description || bundled?.description || ''),
    capacity: typeof row.capacity === 'number' ? row.capacity : (bundled?.capacity ?? 0),
    facilities: Array.isArray(row.facilities) && row.facilities.length > 0 ? row.facilities.map(String) : (bundled?.facilities ?? []),
    liveStatus: String(row.live_status || bundled?.liveStatus || 'Open'),
    lat: typeof row.lat === 'number' ? row.lat : (bundled?.lat ?? 0),
    lng: typeof row.lng === 'number' ? row.lng : (bundled?.lng ?? 0),
    mapX: typeof row.map_x === 'number' ? row.map_x : (bundled?.mapX ?? 0),
    mapY: typeof row.map_y === 'number' ? row.map_y : (bundled?.mapY ?? 0),
    howToReach: String(row.how_to_reach || bundled?.howToReach || ''),
    mapsUrl: row.maps_url ? String(row.maps_url) : bundled?.mapsUrl,
    coordinatorName: String(row.coordinator_name || bundled?.coordinatorName || ''),
    directions: Array.isArray(row.directions) && row.directions.length > 0 ? row.directions : (bundled?.directions ?? []),
  };
}

export function mapEventRow(row: Record<string, any>): FestEvent {
  const id = String(row.id || '');
  const bundled = bundledEventsById.get(id);
  return {
    id,
    title: String(row.title || bundled?.title || ''),
    hindiName: String(row.hindi_name || bundled?.hindiName || ''),
    category: String(row.category || bundled?.category || 'Music'),
    description: String(row.description || bundled?.description || ''),
    rules: String(row.rules || bundled?.rules || ''),
    judgingCriteria: String(row.judging_criteria || bundled?.judgingCriteria || ''),
    day: (typeof row.day === 'number' && row.day > 0 ? row.day : undefined) ?? bundled?.day ?? 0,
    startTime: (row.start_time ? String(row.start_time) : undefined) ?? bundled?.startTime ?? '',
    venueId: (row.venue_id ? String(row.venue_id) : undefined) ?? bundled?.venueId ?? '',
    maxParticipants: Number(row.max_participants ?? bundled?.maxParticipants ?? 0),
    maxAccompanists: Number(row.max_accompanists ?? bundled?.maxAccompanists ?? 0),
    maxTotal: Number(row.max_total ?? bundled?.maxTotal ?? 0),
    minMinutes: row.min_minutes != null ? Number(row.min_minutes) : (bundled?.minMinutes ?? null),
    maxMinutes: row.max_minutes != null ? Number(row.max_minutes) : (bundled?.maxMinutes ?? null),
    durationMin: (typeof row.duration_min === 'number' && row.duration_min > 0 ? row.duration_min : undefined) ?? bundled?.durationMin ?? 0,
    setupMinutes: row.setup_minutes != null ? Number(row.setup_minutes) : (bundled?.setupMinutes ?? null),
    entriesPerUniversity: Number(row.entries_per_university ?? bundled?.entriesPerUniversity ?? 1),
    coordinatorName: String(row.venue_coordinator_name || bundled?.coordinatorName || ''),
    coordinatorPhone: '',
  };
}

export function mapContingentRow(row: Record<string, any>): Contingent {
  return {
    id: String(row.id || ''),
    universityName: String(row.university_name || ''),
    state: String(row.state || ''),
    contactPerson: String(row.professor_name || ''),
  };
}

export function mapNoticeRow(row: Record<string, any>): Notice {
  return {
    id: String(row.id || ''),
    title: String(row.title || ''),
    body: String(row.body || ''),
    type: (['general', 'event', 'alert'].includes(String(row.type)) ? String(row.type) : 'general') as 'general' | 'event' | 'alert',
    eventId: row.event_id ? String(row.event_id) : null,
    pinned: Boolean(row.pinned),
    createdBy: String(row.created_by || ''),
    createdAt: row.created_at ? new Date(row.created_at) : null,
  };
}

export function translateSupabaseError(err: unknown, lang: string = 'en'): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  const code = (err as { code?: string } | null)?.code || '';
  const isHi = lang === 'hi';

  if (code === '42501' || msg.toLowerCase().includes('permission denied') || msg.toLowerCase().includes('row-level security')) {
    return isHi
      ? 'आपको यह बदलाव करने की अनुमति नहीं है। कृपया अपनी भूमिका जांचें या पुनः लॉगिन करें।'
      : "You don't have permission to change this. Please check your role or sign in again.";
  }
  if (msg.toLowerCase().includes('jwt') || msg.toLowerCase().includes('expired')) {
    return isHi
      ? 'सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।'
      : 'Your session expired. Please sign in again.';
  }
  if (msg.toLowerCase().includes('network') || msg.toLowerCase().includes('fetch')) {
    return isHi
      ? 'इंटरनेट कनेक्शन उपलब्ध नहीं है। कृपया पुनः प्रयास करें।'
      : 'Could not save. Check internet and try again.';
  }
  return isHi ? 'सहेजा नहीं जा सका। कृपया पुनः प्रयास करें।' : 'Could not save. Please try again.';
}
