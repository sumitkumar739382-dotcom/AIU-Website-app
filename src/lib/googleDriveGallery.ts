import { supabase } from './supabase';

export interface DriveUploadResult {
  fileId: string;
  imageUrl: string;
  name: string;
  day: number;
  caption: string;
  featured: boolean;
}

export interface DriveListImage {
  fileId: string;
  name: string;
  imageUrl: string;
  category?: string;
  day: number;
  caption: string;
  featured: boolean;
  approved?: boolean;
  status?: string;
  description?: string;
  contactName?: string;
  contactPhone?: string;
  createdAt?: string;
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION_PX = 1600;

async function getStaffAccessToken(): Promise<string> {
  if (!supabase) {
    throw new Error('Unauthorized');
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token?.trim() || '';
  if (!token) {
    throw new Error('Unauthorized');
  }
  return token;
}

export async function prepareImageForUpload(file: File): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPEG, PNG, or WebP).');
  }
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = imgUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode image.'))),
        'image/jpeg',
        0.8,
      );
    });

    if (blob.size > MAX_UPLOAD_BYTES) {
      throw new Error('Image is still larger than 2 MB after compression. Please pick a smaller image.');
    }

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(reader.error || new Error('Failed to read processed image.'));
      reader.readAsDataURL(blob);
    });
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export async function uploadImageToGoogleDrive(
  webAppUrl: string,
  file: File,
  opts: { day: number; caption: string; featured: boolean },
): Promise<DriveUploadResult> {
  const url = webAppUrl.trim();
  if (!url) {
    throw new Error('Google Drive feature is currently unavailable.');
  }
  const token = await getStaffAccessToken();
  const base64 = await prepareImageForUpload(file);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'upload_gallery',
      token,
      base64,
      day: Math.min(5, Math.max(1, opts.day || 1)),
      caption: opts.caption.trim().slice(0, 120),
      featured: Boolean(opts.featured),
    }),
  });
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    fileId?: string;
    imageUrl?: string;
    name?: string;
    day?: number;
    caption?: string;
    featured?: boolean;
  };
  if (!res.ok || !json.ok || !json.imageUrl || !json.fileId) {
    throw new Error(json.error === 'Unauthorized' ? 'Unauthorized: please sign in as festival staff.' : json.error || 'Google Drive upload failed');
  }
  return {
    fileId: json.fileId,
    imageUrl: json.imageUrl,
    name: json.name || file.name,
    day: json.day || opts.day,
    caption: json.caption || opts.caption,
    featured: Boolean(json.featured ?? opts.featured),
  };
}

export function getDriveThumbnailUrl(urlOrPath: string, width = 800): string {
  const m = urlOrPath.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) {
    return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w${width}`;
  }
  return urlOrPath;
}

export function getCachedDriveImages(category: 'gallery' | 'lost_and_found'): DriveListImage[] {
  try {
    const raw = window.localStorage.getItem(`kashi_drive_cache_${category}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DriveListImage[]) : [];
  } catch {
    return [];
  }
}

export function setCachedDriveImages(category: 'gallery' | 'lost_and_found', images: DriveListImage[]): void {
  try {
    window.localStorage.setItem(`kashi_drive_cache_${category}`, JSON.stringify(images));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchImagesFromGoogleDrive(
  webAppUrl: string,
  category?: 'gallery' | 'lost_and_found',
): Promise<DriveListImage[]> {
  const url = webAppUrl.trim();
  if (!url) {
    throw new Error('Google Drive feature is currently unavailable.');
  }
  const targetUrl = category
    ? `${url}${url.includes('?') ? '&' : '?'}category=${encodeURIComponent(category)}`
    : url;
  const res = await fetch(targetUrl);
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    images?: DriveListImage[];
  };
  if (!res.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch images from Google Drive');
  }
  const list = json.images || [];
  const filtered = category
    ? list.filter((item) => (item.category || 'gallery').toLowerCase() === category)
    : list;
  if (category) {
    setCachedDriveImages(category, filtered);
  }
  return filtered;
}

export async function uploadLostAndFoundToGoogleDrive(
  webAppUrl: string,
  file: File,
  opts: { status: 'Lost' | 'Found'; description: string; contactName: string; contactPhone: string },
): Promise<{ ok: true; pending: true; fileId: string }> {
  const url = webAppUrl.trim();
  if (!url) {
    throw new Error('Lost & Found submission is currently unavailable.');
  }
  const description = opts.description.trim();
  const contactName = opts.contactName.trim();
  const contactPhone = opts.contactPhone.trim();
  if (!description || description.length > 300) {
    throw new Error('Description is required (max 300 characters).');
  }
  if (!contactName || contactName.length > 60) {
    throw new Error('Contact name is required (max 60 characters).');
  }
  if (!contactPhone || contactPhone.length > 20 || !/^[0-9 +\-()]+$/.test(contactPhone)) {
    throw new Error('Enter a valid contact phone number (max 20 chars, digits/spaces/-/+()).');
  }

  const base64 = await prepareImageForUpload(file);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'submit_lost_found',
      status: opts.status,
      description,
      contactName,
      contactPhone,
      base64,
    }),
  });
  const json = (await res.json()) as { ok?: boolean; error?: string; fileId?: string };
  if (!res.ok || !json.ok || !json.fileId) {
    throw new Error(json.error || 'Upload failed');
  }
  return { ok: true, pending: true, fileId: json.fileId };
}

export async function listAdmin(
  webAppUrl: string,
  category?: 'gallery' | 'lost_and_found',
): Promise<DriveListImage[]> {
  const url = webAppUrl.trim();
  if (!url) {
    throw new Error('Google Drive feature is currently unavailable.');
  }
  const token = await getStaffAccessToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'list_admin',
      token,
      category,
    }),
  });
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    images?: DriveListImage[];
  };
  if (!res.ok || !json.ok) {
    throw new Error(json.error === 'Unauthorized' ? 'Unauthorized: staff session required.' : json.error || 'Failed to load admin list');
  }
  return json.images || [];
}

export async function approve(webAppUrl: string, fileId: string): Promise<void> {
  const url = webAppUrl.trim();
  if (!url) {
    throw new Error('Google Drive feature is currently unavailable.');
  }
  const token = await getStaffAccessToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'approve',
      token,
      fileId,
    }),
  });
  const json = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !json.ok) {
    throw new Error(json.error === 'Unauthorized' ? 'Unauthorized: staff session required.' : json.error || 'Approve failed');
  }
}

export async function remove(webAppUrl: string, fileId: string): Promise<void> {
  const url = webAppUrl.trim();
  if (!url) {
    throw new Error('Google Drive feature is currently unavailable.');
  }
  const token = await getStaffAccessToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'delete',
      token,
      fileId,
    }),
  });
  const json = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !json.ok) {
    throw new Error(json.error === 'Unauthorized' ? 'Unauthorized: staff session required.' : json.error || 'Delete failed');
  }
}
