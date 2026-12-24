import rawOfficial from '../data/aiu_unifest_content.json';
import rawSample from '../data/official_fest_data.json';
import type {
  Contingent,
  EmergencyContact,
  FestEvent,
  GalleryItem,
  Highlight,
  Notice,
  OfficialFestContent,
  Performer,
  Venue,
} from '../types/fest';

export const officialContent: OfficialFestContent = rawOfficial as unknown as OfficialFestContent;

export interface SampleFestBundle {
  events: FestEvent[];
  venues: Venue[];
  notices: Notice[];
  contingents: Contingent[];
  emergencyContacts: EmergencyContact[];
  highlights: Highlight[];
  gallery: GalleryItem[];
  performersByEvent: Record<string, Performer[]>;
}

function normalizeText(v: string): string {
  return v.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

const specById = new Map(officialContent.events.map((s) => [s.id.toLowerCase(), s]));
const specByNormName = new Map(officialContent.events.map((s) => [normalizeText(s.name), s]));
const officialVenueByNormName = new Map(officialContent.venues.map((v) => [normalizeText(v.name), v]));

export function enrichEventWithBrochure(event: FestEvent): FestEvent {
  const spec = specById.get(event.id.toLowerCase()) || specByNormName.get(normalizeText(event.title));
  if (!spec) return event;
  return {
    ...event,
    hindiName: event.hindiName ?? spec.hindiName ?? null,
    maxParticipants: event.maxParticipants || spec.maxParticipants,
    maxAccompanists: event.maxAccompanists || spec.maxAccompanists,
    maxTotal: event.maxTotal || spec.maxTotal,
    minMinutes: event.minMinutes ?? spec.minMinutes ?? null,
    maxMinutes: event.maxMinutes ?? spec.maxMinutes ?? null,
    setupMinutes: event.setupMinutes ?? spec.setupMinutes ?? null,
    entriesPerUniversity: event.entriesPerUniversity || spec.entriesPerUniversity,
    rules: event.rules || spec.rules.map((r) => `• ${r}`).join('\n'),
    judgingCriteria: event.judgingCriteria || spec.judging.map((j) => `• ${j}`).join('\n'),
  };
}

export function enrichVenueWithBrochure(venue: Venue): Venue {
  const ov = officialVenueByNormName.get(normalizeText(venue.name));
  const hasCoordinates =
    venue.hasCoordinates !== undefined
      ? venue.hasCoordinates
      : venue.lat !== 0 && venue.lng !== 0 && (venue.mapX !== 0.5 || venue.mapY !== 0.5);
  return {
    ...venue,
    qrOnBrochure: venue.qrOnBrochure ?? ov?.qrOnBrochure ?? false,
    hasCoordinates,
  };
}

export function getBundledSampleBundle(): SampleFestBundle {
  const s = rawSample as Record<string, unknown>;
  const rawVenues = (s.venues as Array<Partial<Venue>>) || [];
  const rawEvents = (s.events as Array<Partial<FestEvent>>) || [];
  const rawNotices = (s.notices as Array<Partial<Notice>>) || [];
  const rawContingents = (s.contingents as Array<Partial<Contingent>>) || [];
  const rawEmergency = (s.emergencyContacts as Array<Partial<EmergencyContact>>) || [];
  const rawHighlights = (s.highlights as Array<Partial<Highlight>>) || [];
  const rawGallery = (s.gallery as Array<Partial<GalleryItem>>) || [];
  const rawPerformers = (s.performersByEvent as Record<string, Array<Partial<Performer>>>) || {};

  const venues: Venue[] = rawVenues.map((v) =>
    enrichVenueWithBrochure({
      id: v.id || '',
      name: v.name || '',
      description: v.description || '',
      capacity: v.capacity ?? 0,
      facilities: v.facilities || [],
      liveStatus: v.liveStatus || '',
      lat: v.lat ?? 25.2677,
      lng: v.lng ?? 82.9913,
      mapX: v.mapX ?? 0.5,
      mapY: v.mapY ?? 0.5,
      howToReach: v.howToReach || '',
      mapsUrl: v.mapsUrl,
      coordinatorName: v.coordinatorName || '',
      directions: v.directions || [],
      qrOnBrochure: v.qrOnBrochure,
      hasCoordinates: v.hasCoordinates ?? (v.lat !== undefined && v.lng !== undefined),
    }),
  );

  const events: FestEvent[] = rawEvents.map((e) =>
    enrichEventWithBrochure({
      id: e.id || '',
      title: e.title || '',
      description: e.description || '',
      category: e.category || 'Music',
      day: e.day ?? 0,
      startTime: e.startTime || '',
      durationMin: e.durationMin ?? 0,
      venueId: e.venueId || '',
      rules: e.rules || '',
      judgingCriteria: e.judgingCriteria || '',
      coordinatorName: e.coordinatorName || '',
      coordinatorPhone: e.coordinatorPhone || '',
      hindiName: e.hindiName ?? null,
      maxParticipants: e.maxParticipants ?? 0,
      maxAccompanists: e.maxAccompanists ?? 0,
      maxTotal: e.maxTotal ?? 0,
      minMinutes: e.minMinutes ?? null,
      maxMinutes: e.maxMinutes ?? null,
      setupMinutes: e.setupMinutes ?? null,
      entriesPerUniversity: e.entriesPerUniversity ?? 0,
    }),
  );

  const notices: Notice[] = rawNotices.map((n) => ({
    id: n.id || '',
    title: n.title || '',
    body: n.body || '',
    type: (n.type as Notice['type']) || 'general',
    eventId: n.eventId ?? null,
    createdBy: n.createdBy || 'official',
    pinned: Boolean(n.pinned),
    createdAt: (n as { createdAtMillis?: number }).createdAtMillis
      ? new Date((n as { createdAtMillis?: number }).createdAtMillis as number)
      : null,
  }));

  const contingents: Contingent[] = rawContingents.map((c) => ({
    id: c.id || '',
    universityName: c.universityName || '',
    state: c.state || '',
    contactPerson: c.contactPerson || '',
  }));

  const emergencyContacts: EmergencyContact[] = rawEmergency.map((ec) => ({
    id: ec.id || '',
    label: ec.label || '',
    phone: ec.phone || '',
    order: ec.order ?? 0,
  }));

  const highlights: Highlight[] = rawHighlights.map((h) => ({
    id: h.id || '',
    title: h.title || '',
    subtitle: h.subtitle || '',
    eventId: h.eventId || '',
    order: h.order ?? 0,
  }));

  const gallery: GalleryItem[] = rawGallery.map((g, idx) => ({
    id: g.id || `gal_${idx + 1}`,
    title: g.title || '',
    caption: g.caption || '',
    day: g.day ?? 1,
    imageKey: g.imageKey || 'bhu_hero',
    featured: Boolean(g.featured),
    order: g.order ?? idx + 1,
  }));

  const performersByEvent: Record<string, Performer[]> = {};
  for (const [evId, arr] of Object.entries(rawPerformers)) {
    performersByEvent[evId] = arr
      .map((p, idx) => ({
        id: p.id || `p_${idx + 1}`,
        order: p.order ?? idx + 1,
        name: p.name || '',
        university: p.university || '',
        startTime: p.startTime || '',
        endTime: p.endTime || '',
        status: (p.status as Performer['status']) || 'upcoming',
        notes: p.notes || '',
      }))
      .sort((a, b) => a.order - b.order);
  }

  return { events, venues, notices, contingents, emergencyContacts, highlights, gallery, performersByEvent };
}

export const sampleData: SampleFestBundle = getBundledSampleBundle();

const VENUE_PHOTO_BY_ID: Record<string, string> = {
  swatantrata_bhawan: '/images/venues/venue_swatantrata_bhawan.jpg',
  pt_onkar_nath_thakur_prekshagrih: '/images/venues/venue_onkar_nath.jpg',
  faculty_lounge_faculty_of_law: '/images/venues/venue_faculty_of_law.jpg',
  faculty_of_visual_arts: '/images/venues/venue_visual_arts.jpg',
  k_n_udupa_auditorium: '/images/venues/venue_k_n_udupa.webp',
};

export function getVenuePhotoUrl(venueId: string): string | null {
  return VENUE_PHOTO_BY_ID[venueId] || null;
}
