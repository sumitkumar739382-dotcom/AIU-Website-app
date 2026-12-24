import * as XLSX from 'xlsx';
import type { FestEvent, ParticipantRecord, Venue } from '../types/fest';

export interface TabularSheet {
  headers: string[];
  rows: string[][];
}

export type RegistrationFieldKey = 'name' | 'university' | 'event' | 'category' | 'phone' | 'email' | 'teamSize';
export type ScheduleFieldKey =
  | 'event'
  | 'day'
  | 'date'
  | 'startTime'
  | 'endTime'
  | 'venue'
  | 'order'
  | 'performerName'
  | 'university';

export const REGISTRATION_FIELDS: Array<{ key: RegistrationFieldKey; label: string; required: boolean }> = [
  { key: 'name', label: 'Participant / Team Name', required: true },
  { key: 'university', label: 'University / Contingent', required: true },
  { key: 'event', label: 'Event Name', required: true },
  { key: 'category', label: 'Category', required: false },
  { key: 'phone', label: 'Phone', required: false },
  { key: 'email', label: 'Email', required: false },
  { key: 'teamSize', label: 'Team Size', required: false },
];

export const SCHEDULE_FIELDS: Array<{ key: ScheduleFieldKey; label: string; required: boolean }> = [
  { key: 'event', label: 'Event Title', required: true },
  { key: 'day', label: 'Day (1-10)', required: false },
  { key: 'date', label: 'Date', required: false },
  { key: 'startTime', label: 'Start Time', required: true },
  { key: 'endTime', label: 'End Time', required: false },
  { key: 'venue', label: 'Venue Name', required: true },
  { key: 'order', label: 'Order #', required: false },
  { key: 'performerName', label: 'Performer or Team Name', required: true },
  { key: 'university', label: 'University', required: true },
];

export type ImportRowStatus = 'VALID' | 'DUPLICATE' | 'INVALID';

export interface ValidatedRegistrationRow {
  rowNumber: number;
  name: string;
  university: string;
  event: string;
  category: string;
  phone: string;
  email: string;
  teamSize: number;
  status: ImportRowStatus;
  warningOrError?: string;
  unknownEvent?: boolean;
}

export interface RegistrationImportPreview {
  fileName: string;
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  unknownEventCount: number;
  rows: ValidatedRegistrationRow[];
}

export interface ValidatedScheduleRow {
  rowNumber: number;
  eventTitle: string;
  day: number;
  date: string;
  startTime: string;
  endTime: string;
  venueName: string;
  matchedVenueId?: string;
  order: number;
  performerName: string;
  university: string;
  status: ImportRowStatus;
  warningOrError?: string;
}

export interface ScheduleImportPreview {
  fileName: string;
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  unmatchedVenues: string[];
  rows: ValidatedScheduleRow[];
}

export function parseCsvText(rawText: string): TabularSheet {
  const text = rawText.replace(/^\uFEFF/, '');
  const rawRows: string[][] = [];
  let currentRow: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      currentRow.push(field.trim());
      field = '';
      if (currentRow.some((c) => c.length > 0)) {
        rawRows.push(currentRow);
      }
      currentRow = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || currentRow.length > 0) {
    currentRow.push(field.trim());
    if (currentRow.some((c) => c.length > 0)) {
      rawRows.push(currentRow);
    }
  }

  if (rawRows.length < 2) {
    throw new Error('File must include a header row and at least one data row.');
  }
  const headers = rawRows[0];
  const rows = rawRows.slice(1, 5001);
  return { headers, rows };
}

export async function parseTabularFile(file: File): Promise<TabularSheet> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xls')) {
    throw new Error('Legacy .xls binary format is not supported. Please save as .csv (UTF-8) or .xlsx.');
  }
  if (lower.endsWith('.xlsx')) {
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('Workbook has no sheets.');
    }
    const ws = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const cleaned = matrix
      .map((r) => r.map((cell) => String(cell ?? '').trim()))
      .filter((r) => r.some((c) => c.length > 0));
    if (cleaned.length < 2) {
      throw new Error('Spreadsheet must include a header row and at least one data row.');
    }
    return { headers: cleaned[0], rows: cleaned.slice(1, 5001) };
  }
  const text = await file.text();
  return parseCsvText(text);
}

function normalizeHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function detectRegistrationColumns(headers: string[]): Record<RegistrationFieldKey, number | null> {
  const normalized = headers.map((h, idx) => ({ idx, norm: normalizeHeader(h) }));
  const findCol = (...candidates: string[]) =>
    normalized.find(({ norm }) => candidates.some((c) => norm === c || norm.includes(c)))?.idx ?? null;

  return {
    name: findCol('name', 'participantname', 'teamname', 'participant'),
    university: findCol('university', 'contingent', 'institution', 'college'),
    event: findCol('event', 'eventname', 'competition'),
    category: findCol('category', 'discipline'),
    phone: findCol('phone', 'mobile', 'contact', 'phonenumber'),
    email: findCol('email', 'mail'),
    teamSize: findCol('teamsize', 'members', 'size', 'participants'),
  };
}

export function detectScheduleColumns(headers: string[]): Record<ScheduleFieldKey, number | null> {
  const normalized = headers.map((h, idx) => ({ idx, norm: normalizeHeader(h) }));
  const findCol = (...candidates: string[]) =>
    normalized.find(({ norm }) => candidates.some((c) => norm === c || norm.includes(c)))?.idx ?? null;

  return {
    event: findCol('event', 'eventtitle', 'eventname', 'competition'),
    day: findCol('day', 'festday'),
    date: findCol('date'),
    startTime: findCol('starttime', 'start', 'fromtime'),
    endTime: findCol('endtime', 'end', 'totime'),
    venue: findCol('venue', 'stage', 'hall', 'location'),
    order: findCol('order', 'slot', 'seq', 'serial', 'no'),
    performerName: findCol('performerorteamname', 'performer', 'teamname', 'participant', 'name'),
    university: findCol('university', 'contingent', 'institution'),
  };
}

function registrationDedupeKey(name: string, university: string, event: string): string {
  return `${name.trim().toLowerCase()}|${university.trim().toLowerCase()}|${event.trim().toLowerCase()}`;
}

export function validateRegistrations(
  fileName: string,
  sheet: TabularSheet,
  mapping: Record<RegistrationFieldKey, number | null>,
  existingParticipants: ParticipantRecord[],
  existingEvents: FestEvent[],
): RegistrationImportPreview {
  const existingKeys = new Set(
    existingParticipants.map((p) => registrationDedupeKey(p.name, p.university, p.event)),
  );
  const knownEventTitles = new Set([
    ...existingEvents.map((e) => e.title.trim().toLowerCase()),
    ...existingEvents.map((e) => e.id.trim().toLowerCase()),
  ]);

  const seenInFile = new Set<string>();
  let validCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;
  let unknownEventCount = 0;

  const rows: ValidatedRegistrationRow[] = sheet.rows.map((row, idx) => {
    const rowNumber = idx + 2;
    const cell = (k: RegistrationFieldKey) => {
      const col = mapping[k];
      return col !== null && col !== undefined ? (row[col] ?? '').trim() : '';
    };

    const name = cell('name');
    const university = cell('university');
    const event = cell('event');
    const category = cell('category') || 'Music';
    const phone = cell('phone');
    const email = cell('email');
    const parsedSize = Number.parseInt(cell('teamSize'), 10);
    const teamSize = Number.isFinite(parsedSize) ? Math.min(100, Math.max(1, parsedSize)) : 1;

    const missing: string[] = [];
    if (!name) missing.push('name');
    if (!university) missing.push('university');
    if (!event) missing.push('event');

    if (missing.length > 0) {
      invalidCount++;
      return {
        rowNumber,
        name,
        university,
        event,
        category,
        phone,
        email,
        teamSize,
        status: 'INVALID',
        warningOrError: `Missing required: ${missing.join(', ')}`,
      };
    }

    const key = registrationDedupeKey(name, university, event);
    if (existingKeys.has(key) || seenInFile.has(key)) {
      duplicateCount++;
      return {
        rowNumber,
        name,
        university,
        event,
        category,
        phone,
        email,
        teamSize,
        status: 'DUPLICATE',
        warningOrError: 'Duplicate registration (same name, university & event)',
      };
    }

    seenInFile.add(key);
    const isUnknownEvent = knownEventTitles.size > 0 && !knownEventTitles.has(event.toLowerCase());
    if (isUnknownEvent) unknownEventCount++;
    validCount++;
    return {
      rowNumber,
      name,
      university,
      event,
      category,
      phone,
      email,
      teamSize,
      status: 'VALID',
      warningOrError: isUnknownEvent ? 'Unknown event (will record registration anyway)' : undefined,
      unknownEvent: isUnknownEvent,
    };
  });

  return {
    fileName,
    totalRows: sheet.rows.length,
    validCount,
    duplicateCount,
    invalidCount,
    unknownEventCount,
    rows,
  };
}

export function validateSchedule(
  fileName: string,
  sheet: TabularSheet,
  mapping: Record<ScheduleFieldKey, number | null>,
  existingVenues: Venue[],
): ScheduleImportPreview {
  const venueByLowerName = new Map(existingVenues.map((v) => [v.name.trim().toLowerCase(), v]));
  const unmatchedSet = new Set<string>();
  const seenKeys = new Set<string>();
  let validCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;

  const rows: ValidatedScheduleRow[] = sheet.rows.map((row, idx) => {
    const rowNumber = idx + 2;
    const cell = (k: ScheduleFieldKey) => {
      const col = mapping[k];
      return col !== null && col !== undefined ? (row[col] ?? '').trim() : '';
    };

    const eventTitle = cell('event');
    const dayDigits = cell('day').replace(/[^0-9]/g, '');
    const parsedDay = Number.parseInt(dayDigits, 10);
    const day = Number.isFinite(parsedDay) ? Math.min(10, Math.max(1, parsedDay)) : 1;
    const date = cell('date');
    const startTime = cell('startTime');
    const endTime = cell('endTime') || startTime;
    const venueName = cell('venue');
    const parsedOrder = Number.parseInt(cell('order'), 10);
    const order = Number.isFinite(parsedOrder) ? Math.min(500, Math.max(1, parsedOrder)) : idx + 1;
    const performerName = cell('performerName');
    const university = cell('university');

    const missing: string[] = [];
    if (!eventTitle) missing.push('event');
    if (!startTime) missing.push('start time');
    if (!venueName) missing.push('venue');
    if (!performerName) missing.push('performer');
    if (!university) missing.push('university');

    const matchedVenue =
      venueByLowerName.get(venueName.toLowerCase()) ||
      existingVenues.find((v) => v.id.toLowerCase() === venueName.toLowerCase());

    if (missing.length > 0) {
      invalidCount++;
      return {
        rowNumber,
        eventTitle,
        day,
        date,
        startTime,
        endTime,
        venueName,
        matchedVenueId: matchedVenue?.id,
        order,
        performerName,
        university,
        status: 'INVALID',
        warningOrError: `Missing required: ${missing.join(', ')}`,
      };
    }

    if (!matchedVenue && venueName) {
      unmatchedSet.add(venueName);
    }

    const dedupeKey = `${eventTitle.toLowerCase()}|${day}|${order}|${performerName.toLowerCase()}|${university.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) {
      duplicateCount++;
      return {
        rowNumber,
        eventTitle,
        day,
        date,
        startTime,
        endTime,
        venueName,
        matchedVenueId: matchedVenue?.id,
        order,
        performerName,
        university,
        status: 'DUPLICATE',
        warningOrError: 'Duplicate schedule slot in file',
      };
    }

    seenKeys.add(dedupeKey);
    validCount++;
    return {
      rowNumber,
      eventTitle,
      day,
      date,
      startTime,
      endTime,
      venueName,
      matchedVenueId: matchedVenue?.id,
      order,
      performerName,
      university,
      status: 'VALID',
      warningOrError: !matchedVenue ? `Unmatched venue '${venueName}'` : undefined,
    };
  });

  return {
    fileName,
    totalRows: sheet.rows.length,
    validCount,
    duplicateCount,
    invalidCount,
    unmatchedVenues: Array.from(unmatchedSet),
    rows,
  };
}
