const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

export function formatDateDDMMYYYY(iso?: string | null, fallback = 'Unavailable'): string {
  const raw = (iso || '').trim();
  if (!raw) return fallback;
  const m = raw.match(ISO_DATE_RE);
  if (m) {
    return `${m[3]}-${m[2]}-${m[1]}`;
  }
  return raw;
}

export function formatDateTimeDDMMYYYY(epochMs?: number | null, fallback = 'Unavailable'): string {
  if (!epochMs || epochMs <= 0) return fallback;
  const d = new Date(epochMs);
  if (Number.isNaN(d.getTime())) return fallback;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hours = d.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy}, ${hh}:${min} ${ampm}`;
}

export function formatDateRangeDDMMYYYY(startIso?: string | null, endIso?: string | null, fallback = 'Unavailable'): string {
  const s = formatDateDDMMYYYY(startIso, '');
  const e = formatDateDDMMYYYY(endIso, '');
  return s && e ? `${s} to ${e}` : fallback;
}
