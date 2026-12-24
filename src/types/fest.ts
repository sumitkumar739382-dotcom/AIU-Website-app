export type Timestamp = { toDate: () => Date } | Date | string | number;

export type StaffRole = 'public' | 'official' | 'organiser' | 'developer' | 'super_admin';

export function parseStaffRole(raw?: string | null): StaffRole {
  switch ((raw || '').toLowerCase()) {
    case 'super_admin':
      return 'super_admin';
    case 'developer':
      return 'developer';
    case 'organiser':
      return 'organiser';
    case 'official':
      return 'official';
    default:
      return 'public';
  }
}

export function isSuperAdminRole(role: StaffRole | string): boolean {
  const norm = role.toLowerCase();
  return norm === 'developer' || norm === 'super_admin';
}

export function getRoleDisplayName(role: string): string {
  switch (role.toLowerCase()) {
    case 'developer':
    case 'super_admin':
      return 'Super Admin';
    case 'organiser':
      return 'Admin / Organiser';
    case 'official':
      return 'Official';
    default:
      return 'Public';
  }
}

export const RoleGuard = {
  canAccessAdmin: (role: StaffRole, disabled: boolean) =>
    !disabled && (role === 'official' || role === 'organiser' || isSuperAdminRole(role)),
  canPostNotices: (role: StaffRole, disabled: boolean) =>
    !disabled && (role === 'official' || role === 'organiser' || isSuperAdminRole(role)),
  canManageNotices: (role: StaffRole, disabled: boolean) =>
    !disabled && (role === 'organiser' || isSuperAdminRole(role)),
  canManageFestivalContent: (role: StaffRole, disabled: boolean) =>
    !disabled && (role === 'organiser' || isSuperAdminRole(role)),
  canRunImports: (role: StaffRole, disabled: boolean) =>
    !disabled && (role === 'organiser' || isSuperAdminRole(role)),
  canManageParticipants: (role: StaffRole, disabled: boolean) =>
    !disabled && (role === 'organiser' || isSuperAdminRole(role)),
  canManageStaffAccounts: (role: StaffRole, disabled: boolean) =>
    !disabled && isSuperAdminRole(role),
  canViewAuditLog: (role: StaffRole, disabled: boolean) =>
    !disabled && isSuperAdminRole(role),
  canToggleMaintenance: (role: StaffRole, disabled: boolean) =>
    !disabled && isSuperAdminRole(role),
};

export const INTERNAL_DOMAIN = 'aiuBHU.internal';
const VALID_LOCAL_REGEX = /^[a-z0-9._-]{2,64}$/;

export const UserIdMapper = {
  INTERNAL_DOMAIN,
  toAuthEmail(input: string): string {
    const trimmed = input.trim();
    if (!trimmed) {
      throw new Error('Please enter your Staff User ID.');
    }
    let local: string;
    if (trimmed.includes('@')) {
      const atIdx = trimmed.indexOf('@');
      const beforeAt = trimmed.slice(0, atIdx);
      const domain = trimmed.slice(atIdx + 1);
      if (domain.toLowerCase() !== INTERNAL_DOMAIN.toLowerCase()) {
        throw new Error(`Invalid domain. Enter your User ID or @${INTERNAL_DOMAIN} address.`);
      }
      local = beforeAt.toLowerCase();
    } else {
      local = trimmed.toLowerCase();
    }
    if (!VALID_LOCAL_REGEX.test(local)) {
      throw new Error("Invalid Staff User ID: must be 2-64 characters (a-z, 0-9, '.', '_', or '-').");
    }
    return `${local}@${INTERNAL_DOMAIN}`;
  },
  fromSyntheticEmail(email: string): string {
    const atIdx = email.indexOf('@');
    return atIdx > 0 ? email.slice(0, atIdx).toLowerCase() : email.trim().toLowerCase();
  },
};

export const BHU_CAMPUS_CONSTANTS = {
  SINGH_DWAR_MAP_X: 0.567,
  SINGH_DWAR_MAP_Y: 0.113,
  SINGH_DWAR_LABEL: 'BHU Lanka Gate',
};

export interface StaffMember {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  role: 'official' | 'organiser' | 'developer' | 'super_admin';
  disabled: boolean;
  mustChangePassword: boolean;
  createdBy: string;
  lastLoginAt?: Timestamp | Date | null;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface FestEvent {
  id: string;
  title: string;
  description: string;
  category: string;
  day: number;
  startTime: string;
  durationMin: number;
  venueId: string;
  rules: string;
  judgingCriteria: string;
  coordinatorName: string;
  coordinatorPhone: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
  hindiName?: string | null;
  maxParticipants?: number;
  maxAccompanists?: number;
  maxTotal?: number;
  minMinutes?: number | null;
  maxMinutes?: number | null;
  setupMinutes?: number | null;
  entriesPerUniversity?: number;
}

export interface Performer {
  id: string;
  order: number;
  name: string;
  university: string;
  startTime: string;
  endTime: string;
  status: 'upcoming' | 'live' | 'done';
  notes?: string;
}

export interface VenueDirection {
  from: string;
  steps: string[];
}

export interface Venue {
  id: string;
  name: string;
  description: string;
  capacity: number;
  facilities: string[];
  liveStatus: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  howToReach: string;
  mapsUrl?: string;
  coordinatorName?: string;
  directions: VenueDirection[];
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
  qrOnBrochure?: boolean;
  hasCoordinates?: boolean;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  type: 'general' | 'event' | 'alert';
  eventId?: string | null;
  createdBy: string;
  createdAt?: Timestamp | Date | null;
  pinned: boolean;
}

export interface Contingent {
  id: string;
  universityName: string;
  state: string;
  contactPerson: string;
  createdAt?: Timestamp | Date | null;
}

export interface EmergencyContact {
  id: string;
  label: string;
  phone: string;
  order: number;
}

export interface Highlight {
  id: string;
  title: string;
  subtitle: string;
  eventId: string;
  order: number;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  day: number;
  imageKey: string;
  featured: boolean;
  order: number;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  action: string;
  targetPath: string;
  details?: string;
  timestamp?: Timestamp | Date | null;
}

export interface AppConfig {
  id: string;
  maintenanceMode: boolean;
  bannerMessage: string;
  minSupportedVersionCode: number;
  updatedBy: string;
  updatedAt?: Timestamp | Date | null;
}

export interface ParticipantRecord {
  id: string;
  name: string;
  university: string;
  event: string;
  category: string;
  phone: string;
  email: string;
  teamSize: number;
  importId: string;
  createdBy: string;
  createdAt?: Timestamp | Date | null;
}

export interface ImportBatchRecord {
  id: string;
  importType: 'registrations' | 'schedule';
  fileName: string;
  createdCount: number;
  createdParticipantIds: string[];
  createdContingentIds: string[];
  createdEventIds: string[];
  createdPerformerPaths: string[];
  createdBy: string;
  createdAt?: Timestamp | Date | null;
}

export interface OfficialEventSpec {
  id: string;
  category: string;
  name: string;
  hindiName?: string | null;
  maxParticipants: number;
  maxAccompanists: number;
  maxTotal: number;
  minMinutes?: number | null;
  maxMinutes?: number | null;
  setupMinutes?: number | null;
  entriesPerUniversity: number;
  rules: string[];
  judging: string[];
}

export interface OfficialFestContent {
  _source?: string;
  festival: {
    fullName: string;
    brandName: string;
    brandNameHindi: string;
    tagline?: string | null;
    dates: { start: string; end: string; display: string };
    host: string;
    organiser: string;
    contactEmail: string;
    registrationPortal: string;
    registrationManual: string;
  };
  contacts: Array<{
    name: string;
    role: string;
    email?: string | null;
    phone?: string | null;
  }>;
  venues: Array<{ name: string; qrOnBrochure?: boolean }>;
  gates: string[];
  howToReach: {
    mainEntry: string;
    options: Array<{ from: string; distanceKm: number; via: string[] }>;
  };
  events: OfficialEventSpec[];
  culturalProcession: {
    note: string;
    types: string[];
    rules: string[];
  };
  eligibility: string[];
  contingent: {
    maxStrength: number;
    composition: string;
    notes: string[];
  };
  registration: {
    provisionalDeadline: string;
    detailedEntryDeadline: string;
    feePerIndividualINR: number;
    feeAppliesTo: string;
    cautionDepositINR: number;
    cautionDepositNote: string;
    payment: {
      mode: string;
      bank: string;
      accountName: string;
      branch: string;
      accountNumber: string;
      micr: string;
      ifsc: string;
    };
    steps: string[];
    checklist: string[];
  };
  logistics: {
    idCard: string;
    travel: string;
    food: string;
    accommodation: string;
    clothing: string;
    photos: string;
  };
  safetyAndRules: {
    medical: string[];
    discipline: string[];
    props: string;
    disqualification: string;
    newItems: string;
  };
  judgmentAndAppeals: string[];
  about: {
    aiu: string;
    bhu: string;
  };
  organisingCommittee: {
    patron: { name: string; role: string };
    jointSecretary: { name: string; role: string };
    culturalCoordinator: { name: string; role: string };
    organisingSecretary: { name: string; role: string };
    members: Array<{ name: string; role: string }>;
    coreCommittee: Array<{ name: string; department: string; responsibility: string }>;
  };
  festCommittees?: Array<{
    name: string;
    chairperson?: string | null;
    coChairperson?: string | null;
    members: string[];
  }>;
  developerTeam?: Array<{ name: string; details?: string }>;
}

export type StaffSessionState =
  | { kind: 'public' }
  | { kind: 'checking' }
  | { kind: 'denied'; message: string }
  | { kind: 'authenticated'; uid: string; staff: StaffMember; role: StaffRole; requiresPasswordChange: boolean };
