// Supabase Edge Function: submit-lost-found
// Handles:
//   GET  -> Public open Lost items ONLY (no reporter_name, no reporter_phone, no Found items)
//           with short-lived signed URLs from the private "lost-found" bucket.
//   POST -> multipart/form-data submission for "lost" or "found":
//           1. Verifies Cloudflare Turnstile token server-side (fail-closed)
//           2. Rate limits by SHA-256 hashed IP in public.lost_found_rate_limits
//           3. Validates required fields, MIME type, size (<= 2 MB), and image magic bytes
//           4. Uploads photo to private "lost-found" bucket and inserts into public.lost_found_items
//              using SUPABASE_SERVICE_ROLE_KEY (rolls back uploaded photo on DB insert error)
//
// Required Edge Function secrets:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//   TURNSTILE_SECRET_KEY
// Optional secrets:
//   ALLOWED_ORIGINS (comma-separated, defaults to "https://youthfestbhu.vercel.app")
//   RATE_LIMIT_SALT (optional extra salt for IP hashing)

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_MULTIPART_BYTES = 4 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_WINDOW_SECONDS = 900;
const RATE_LIMIT_MAX_REQUESTS = 5;
const GET_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const GET_RATE_LIMIT_WINDOW_SECONDS = 60;
const GET_RATE_LIMIT_MAX_REQUESTS = 60;
const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour
const BUCKET = 'lost-found';

function getAllowedOrigins(): string[] {
  const raw = Deno.env.get('ALLOWED_ORIGINS') || 'https://youthfestbhu.vercel.app';
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('origin') || '').replace(/\/+$/, '');
  const allowed = getAllowedOrigins();
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0] || 'https://youthfestbhu.vercel.app';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
    'Vary': 'Origin',
  };
}

function jsonResponse(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function serviceHeaders(serviceKey: string, extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    ...extra,
  };
}

function detectImageType(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return 'unknown';
}

async function verifyTurnstile(token: string, ip: string, secret: string): Promise<boolean> {
  if (!token || !secret) return false;
  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);
  if (ip && ip !== 'unknown') form.set('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  if (!res.ok) return false;
  const data = await res.json().catch(() => null);
  return Boolean(data?.success === true);
}

async function checkAndRecordRateLimit(
  supabaseUrl: string,
  serviceKey: string,
  ipHash: string,
  windowMs = RATE_LIMIT_WINDOW_MS,
  windowSeconds = RATE_LIMIT_WINDOW_SECONDS,
  maxRequests = RATE_LIMIT_MAX_REQUESTS,
): Promise<boolean> {
  // Prefer atomic PostgreSQL RPC (migration 0012) to prevent TOCTOU races.
  const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/check_lost_found_rate_limit`, {
    method: 'POST',
    headers: serviceHeaders(serviceKey, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      p_ip_hash: ipHash,
      p_window_seconds: windowSeconds,
      p_max_requests: maxRequests,
    }),
  });
  if (rpcRes.ok) {
    const allowed = await rpcRes.json().catch(() => false);
    return allowed === true;
  }
  // Only fall back when the RPC has not yet been deployed (404 / missing function).
  if (rpcRes.status !== 404) {
    return false;
  }

  const windowStart = new Date(Date.now() - windowMs).toISOString();
  const countRes = await fetch(
    `${supabaseUrl}/rest/v1/lost_found_rate_limits?select=id&ip_hash=eq.${encodeURIComponent(ipHash)}&created_at=gte.${encodeURIComponent(windowStart)}`,
    {
      method: 'GET',
      headers: serviceHeaders(serviceKey),
    },
  );
  if (!countRes.ok) {
    // Fail closed if rate-limit table cannot be checked
    return false;
  }
  const rows = await countRes.json().catch(() => []);
  if (Array.isArray(rows) && rows.length >= maxRequests) {
    return false;
  }

  // Record this attempt and fail closed if insert fails
  const recordRes = await fetch(`${supabaseUrl}/rest/v1/lost_found_rate_limits`, {
    method: 'POST',
    headers: serviceHeaders(serviceKey, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify({ ip_hash: ipHash }),
  });
  if (!recordRes.ok) {
    return false;
  }

  // Best-effort cleanup of records older than 24 hours
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  fetch(
    `${supabaseUrl}/rest/v1/lost_found_rate_limits?created_at=lt.${encodeURIComponent(cutoff)}`,
    {
      method: 'DELETE',
      headers: serviceHeaders(serviceKey),
    },
  ).catch(() => {});

  return true;
}

async function createSignedUrls(
  supabaseUrl: string,
  serviceKey: string,
  paths: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (paths.length === 0) return map;

  const res = await fetch(`${supabaseUrl}/storage/v1/object/sign/${BUCKET}`, {
    method: 'POST',
    headers: serviceHeaders(serviceKey, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ expiresIn: SIGNED_URL_TTL_SECONDS, paths }),
  });
  if (!res.ok) return map;
  const json = await res.json().catch(() => []);
  if (!Array.isArray(json)) return map;

  for (const entry of json) {
    if (!entry?.path || !entry?.signedURL) continue;
    const raw = String(entry.signedURL);
    const full = raw.startsWith('http') ? raw : `${supabaseUrl}/storage/v1${raw.startsWith('/') ? '' : '/'}${raw}`;
    map.set(String(entry.path), full);
  }
  return map;
}

function isSafeStoragePath(path: string): boolean {
  const clean = String(path || '').trim();
  if (!clean || clean.startsWith('/') || /^https?:\/\//i.test(clean) || clean.includes('..') || clean.includes('\\')) {
    return false;
  }
  return /^(lost|found)\/[a-zA-Z0-9._-]+$/.test(clean);
}

function encodeStoragePath(path: string): string {
  return path.split('/').map((seg) => encodeURIComponent(seg)).join('/');
}

async function deleteStorageObject(
  supabaseUrl: string,
  serviceKey: string,
  path: string,
): Promise<void> {
  if (!isSafeStoragePath(path)) return;
  await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}/${encodeStoragePath(path)}`, {
    method: 'DELETE',
    headers: serviceHeaders(serviceKey),
  }).catch(() => {});
}

Deno.serve(async (req: Request): Promise<Response> => {
  const cors = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ ok: false, error: 'Server is not configured.' }, 503, cors);
  }

  // GET: public open Lost items ONLY (strictly no name, no phone, no Found items)
  if (req.method === 'GET') {
    const getIp = getClientIp(req);
    const getSalt = Deno.env.get('RATE_LIMIT_SALT') || Deno.env.get('TURNSTILE_SECRET_KEY')?.slice(0, 16) || 'kym2027';
    const getIpHash = await sha256Hex(`get|${getIp}|${getSalt}`);
    const getAllowed = await checkAndRecordRateLimit(
      supabaseUrl,
      serviceKey,
      getIpHash,
      GET_RATE_LIMIT_WINDOW_MS,
      GET_RATE_LIMIT_WINDOW_SECONDS,
      GET_RATE_LIMIT_MAX_REQUESTS,
    );
    if (!getAllowed) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please wait a minute and try again.' }, 429, cors);
    }

    const query =
      'select=id,kind,item,description,place,item_date,photo_path,status,created_at' +
      '&kind=eq.lost&status=eq.open&order=created_at.desc&limit=100';
    const res = await fetch(`${supabaseUrl}/rest/v1/lost_found_items?${query}`, {
      method: 'GET',
      headers: serviceHeaders(serviceKey),
    });
    if (!res.ok) {
      return jsonResponse({ ok: false, error: 'Could not load Lost & Found items.' }, 502, cors);
    }
    const rows = await res.json().catch(() => []);
    const list = Array.isArray(rows) ? rows : [];
    const paths = list
      .map((r) => (r.photo_path ? String(r.photo_path) : ''))
      .filter((p) => isSafeStoragePath(p));
    const signedMap = await createSignedUrls(supabaseUrl, serviceKey, paths);

    const items = list.map((r) => ({
      id: String(r.id || ''),
      kind: 'lost',
      item: String(r.item || ''),
      description: String(r.description || ''),
      place: String(r.place || ''),
      itemDate: r.item_date ? String(r.item_date) : '',
      photoUrl: r.photo_path && isSafeStoragePath(String(r.photo_path)) ? (signedMap.get(String(r.photo_path)) || '') : '',
      status: 'open',
      createdAt: r.created_at ? String(r.created_at) : '',
    }));
    return jsonResponse({ ok: true, items }, 200, cors);
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, cors);
  }

  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY') || '';
  if (!turnstileSecret) {
    return jsonResponse({ ok: false, error: 'Verification service is not configured.' }, 503, cors);
  }

  const contentType = req.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return jsonResponse({ ok: false, error: 'Expected multipart form submission.' }, 400, cors);
  }

  const contentLength = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BYTES) {
    return jsonResponse({ ok: false, error: 'Submission is too large (max 2 MB image).' }, 413, cors);
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid form submission.' }, 400, cors);
  }

  const ip = getClientIp(req);
  const turnstileToken = String(formData.get('cf-turnstile-response') || '').trim();
  const turnstileOk = await verifyTurnstile(turnstileToken, ip, turnstileSecret);
  if (!turnstileOk) {
    return jsonResponse({ ok: false, error: 'Security verification failed. Please complete the check and try again.' }, 403, cors);
  }

  const rateSalt = Deno.env.get('RATE_LIMIT_SALT') || turnstileSecret.slice(0, 16);
  const ipHash = await sha256Hex(`post|${ip}|${rateSalt}`);
  const allowed = await checkAndRecordRateLimit(
    supabaseUrl,
    serviceKey,
    ipHash,
    RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_WINDOW_SECONDS,
    RATE_LIMIT_MAX_REQUESTS,
  );
  if (!allowed) {
    return jsonResponse({ ok: false, error: 'Too many submissions. Please wait 15 minutes and try again.' }, 429, cors);
  }

  const kind = String(formData.get('kind') || '').trim().toLowerCase();
  if (kind !== 'lost' && kind !== 'found') {
    return jsonResponse({ ok: false, error: 'Choose either Lost or Found.' }, 400, cors);
  }

  const item = String(formData.get('item') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const place = String(formData.get('place') || '').trim();
  const itemDate = String(formData.get('item_date') || '').trim();
  const reporterName = String(formData.get('reporter_name') || '').trim();
  const reporterPhone = String(formData.get('reporter_phone') || '').trim();
  const rawPhoto = formData.get('photo');
  const photoFile = rawPhoto instanceof File && rawPhoto.size > 0 ? rawPhoto : null;

  if (!description || description.length > 500) {
    return jsonResponse({ ok: false, error: 'Description is required (max 500 characters).' }, 400, cors);
  }
  if (!place || place.length > 160) {
    return jsonResponse({ ok: false, error: 'Place is required (max 160 characters).' }, 400, cors);
  }

  if (kind === 'lost') {
    if (!item || item.length > 120) {
      return jsonResponse({ ok: false, error: 'Item name is required (max 120 characters).' }, 400, cors);
    }
    if (!isValidIsoDate(itemDate)) {
      return jsonResponse({ ok: false, error: 'Please provide a valid date.' }, 400, cors);
    }
    if (!reporterName || reporterName.length > 80) {
      return jsonResponse({ ok: false, error: 'Your name is required (max 80 characters).' }, 400, cors);
    }
    if (!reporterPhone || reporterPhone.length < 6 || reporterPhone.length > 24 || !/^[0-9 +\-()]+$/.test(reporterPhone)) {
      return jsonResponse({ ok: false, error: 'Please provide a valid phone number.' }, 400, cors);
    }
  } else {
    if (!photoFile) {
      return jsonResponse({ ok: false, error: 'A photo is required for found items.' }, 400, cors);
    }
    if (item.length > 120) {
      return jsonResponse({ ok: false, error: 'Item name must be 120 characters or fewer.' }, 400, cors);
    }
    if (itemDate && !isValidIsoDate(itemDate)) {
      return jsonResponse({ ok: false, error: 'Invalid date format.' }, 400, cors);
    }
    if (reporterName.length > 80) {
      return jsonResponse({ ok: false, error: 'Name must be 80 characters or fewer.' }, 400, cors);
    }
    if (reporterPhone && (reporterPhone.length > 24 || !/^[0-9 +\-()]+$/.test(reporterPhone))) {
      return jsonResponse({ ok: false, error: 'Invalid phone number.' }, 400, cors);
    }
  }

  let photoPath: string | null = null;
  if (photoFile) {
    if (photoFile.size > MAX_UPLOAD_BYTES) {
      return jsonResponse({ ok: false, error: 'Image must be 2 MB or smaller.' }, 400, cors);
    }
    const declaredMime = String(photoFile.type || '').toLowerCase();
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(declaredMime)) {
      return jsonResponse({ ok: false, error: 'Only JPEG, PNG, or WebP images are allowed.' }, 400, cors);
    }
    const bytes = new Uint8Array(await photoFile.arrayBuffer());
    const detected = detectImageType(bytes);
    if (!detected || detected.mime !== declaredMime) {
      return jsonResponse({ ok: false, error: 'The uploaded file is not a valid JPEG, PNG, or WebP image.' }, 400, cors);
    }

    photoPath = `${kind}/${crypto.randomUUID()}.${detected.ext}`;
    const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}/${photoPath}`, {
      method: 'POST',
      headers: serviceHeaders(serviceKey, {
        'Content-Type': detected.mime,
        'x-upsert': 'false',
      }),
      body: bytes,
    });
    if (!uploadRes.ok) {
      return jsonResponse({ ok: false, error: 'Could not store photo. Please try again.' }, 502, cors);
    }
  }

  const row = {
    kind,
    item: item || '',
    description,
    place,
    item_date: itemDate || null,
    reporter_name: reporterName || null,
    reporter_phone: reporterPhone || null,
    photo_path: photoPath,
    status: 'open',
  };

  const insertRes = await fetch(`${supabaseUrl}/rest/v1/lost_found_items`, {
    method: 'POST',
    headers: serviceHeaders(serviceKey, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }),
    body: JSON.stringify(row),
  });

  if (!insertRes.ok) {
    if (photoPath) {
      await deleteStorageObject(supabaseUrl, serviceKey, photoPath);
    }
    return jsonResponse({ ok: false, error: 'Could not save report. Please try again.' }, 502, cors);
  }

  const created = await insertRes.json().catch(() => []);
  const id = Array.isArray(created) && created[0]?.id ? String(created[0].id) : '';
  return jsonResponse({ ok: true, id, kind }, 201, cors);
});
