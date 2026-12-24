/**
 * Google Apps Script Web App for Kashi Yuva Mahotsav 2027 Gallery & Lost & Found (Google Drive)
 *
 * Setup:
 * 1. Go to https://script.google.com -> New project and paste this entire file into Code.gs.
 * 2. Open Project Settings -> Script Properties and add:
 *      - SUPABASE_URL       : https://<your-project-ref>.supabase.co
 *      - SUPABASE_ANON_KEY  : Your project's Supabase anon / publishable key
 *      - FOLDER_ID          : (Optional) Google Drive folder ID (if omitted, uses "Kashi_Yuva_Mahotsav_Gallery")
 * 3. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and configure it via VITE_GDRIVE_UPLOAD_URL or Admin -> Gallery -> Google Drive Web App URL.
 */

var DEFAULT_FOLDER_NAME = 'Kashi_Yuva_Mahotsav_Gallery';
var MAX_IMAGE_BYTES = 2 * 1024 * 1024;
var RATE_LIMIT_MAX = 20;
var RATE_LIMIT_WINDOW_SEC = 600;
var ALLOWED_STAFF_ROLES = {
  organiser: true,
  developer: true,
  super_admin: true,
};

function getConfig_() {
  var props = PropertiesService.getScriptProperties();
  var supabaseUrl = String(props.getProperty('SUPABASE_URL') || '').trim().replace(/\/+$/, '');
  var supabaseAnonKey = String(props.getProperty('SUPABASE_ANON_KEY') || '').trim();
  var folderId = String(props.getProperty('FOLDER_ID') || '').trim();
  return {
    supabaseUrl: supabaseUrl,
    supabaseAnonKey: supabaseAnonKey,
    folderId: folderId,
  };
}

function getGalleryFolder_() {
  var cfg = getConfig_();
  if (cfg.folderId) {
    return DriveApp.getFolderById(cfg.folderId);
  }
  var existing = DriveApp.getFoldersByName(DEFAULT_FOLDER_NAME);
  if (existing.hasNext()) {
    return existing.next();
  }
  return DriveApp.createFolder(DEFAULT_FOLDER_NAME);
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function maskPhone_(raw) {
  var clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return clean.slice(0, 2) + new Array(clean.length - 3).join('*') + clean.slice(-2);
}

function parseMeta_(file) {
  try {
    return JSON.parse(file.getDescription() || '{}') || {};
  } catch (err) {
    return {};
  }
}

function buildPublicItem_(file, meta) {
  var id = file.getId();
  var category = String(meta.category || 'gallery').toLowerCase();
  var isLostFound = category === 'lost_and_found';
  var item = {
    fileId: id,
    name: file.getName(),
    imageUrl: 'https://lh3.googleusercontent.com/d/' + id,
    category: category,
    day: Number(meta.day) || 1,
    caption: meta.caption || file.getName().replace(/\.[^.]+$/, ''),
    featured: Boolean(meta.featured),
    approved: meta.approved === true,
    status: meta.status || 'Lost',
    description: meta.description || '',
    createdAt: file.getDateCreated().toISOString(),
  };
  if (isLostFound) {
    item.contactPhone = maskPhone_(meta.contactPhone);
  }
  return item;
}

function buildAdminItem_(file, meta) {
  var id = file.getId();
  var category = String(meta.category || 'gallery').toLowerCase();
  return {
    fileId: id,
    name: file.getName(),
    imageUrl: 'https://lh3.googleusercontent.com/d/' + id,
    category: category,
    day: Number(meta.day) || 1,
    caption: meta.caption || file.getName().replace(/\.[^.]+$/, ''),
    featured: Boolean(meta.featured),
    approved: meta.approved === true,
    status: meta.status || 'Lost',
    description: meta.description || '',
    contactName: meta.contactName || '',
    contactPhone: meta.contactPhone || '',
    createdAt: file.getDateCreated().toISOString(),
  };
}

function verifyStaffToken_(token) {
  var cleanToken = String(token || '').trim();
  if (!cleanToken) return false;
  var cfg = getConfig_();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY script property');
    return false;
  }

  var authHeaders = {
    apikey: cfg.supabaseAnonKey,
    Authorization: 'Bearer ' + cleanToken,
  };

  var userRes = UrlFetchApp.fetch(cfg.supabaseUrl + '/auth/v1/user', {
    method: 'get',
    headers: authHeaders,
    muteHttpExceptions: true,
  });
  if (userRes.getResponseCode() !== 200) {
    return false;
  }
  var userJson = JSON.parse(userRes.getContentText() || '{}');
  var userId = String(userJson.id || '').trim();
  if (!userId) {
    return false;
  }

  var staffUrl = cfg.supabaseUrl + '/rest/v1/staff?id=eq.' + encodeURIComponent(userId) + '&select=role,disabled';
  var staffRes = UrlFetchApp.fetch(staffUrl, {
    method: 'get',
    headers: authHeaders,
    muteHttpExceptions: true,
  });
  if (staffRes.getResponseCode() !== 200) {
    return false;
  }
  var rows = JSON.parse(staffRes.getContentText() || '[]');
  if (!Array.isArray(rows) || rows.length === 0) {
    return false;
  }
  var staff = rows[0] || {};
  var role = String(staff.role || '').toLowerCase();
  return Boolean(ALLOWED_STAFF_ROLES[role]) && staff.disabled === false;
}

function detectImageType_(bytes) {
  if (!bytes || bytes.length < 12) return null;
  var b = function (idx) { return bytes[idx] & 0xff; };

  // JPEG: FF D8 FF
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) {
    return { mimeType: 'image/png', ext: 'png' };
  }
  // WebP: "RIFF" ... "WEBP"
  if (
    b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 &&
    b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }
  return null;
}

function validateAndDecodeImage_(base64Input) {
  var raw = String(base64Input || '').trim();
  if (!raw) return { error: 'Missing image data' };
  var commaIdx = raw.indexOf(',');
  if (commaIdx >= 0 && raw.slice(0, commaIdx).indexOf('base64') >= 0) {
    raw = raw.slice(commaIdx + 1);
  }
  var bytes = Utilities.base64Decode(raw);
  if (!bytes || bytes.length === 0) {
    return { error: 'Invalid image data' };
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    return { error: 'Image exceeds 2 MB limit' };
  }
  var detected = detectImageType_(bytes);
  if (!detected) {
    return { error: 'Unsupported image format. Only JPEG, PNG, and WebP are allowed' };
  }
  return {
    bytes: bytes,
    mimeType: detected.mimeType,
    ext: detected.ext,
  };
}

function checkSubmitRateLimit_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var cache = CacheService.getScriptCache();
    var key = 'lnf_submit_count';
    var current = Number(cache.get(key) || '0') || 0;
    if (current >= RATE_LIMIT_MAX) {
      return false;
    }
    cache.put(key, String(current + 1), RATE_LIMIT_WINDOW_SEC);
    return true;
  } finally {
    lock.releaseLock();
  }
}

function getFolderFileById_(folder, fileId) {
  var cleanId = String(fileId || '').trim();
  if (!cleanId) return null;
  var file = DriveApp.getFileById(cleanId);
  var parents = file.getParents();
  var targetId = folder.getId();
  while (parents.hasNext()) {
    if (parents.next().getId() === targetId) {
      return file;
    }
  }
  return null;
}

function doGet(e) {
  try {
    var requestedCategory = (e && e.parameter && e.parameter.category)
      ? String(e.parameter.category).trim().toLowerCase()
      : '';
    var folder = getGalleryFolder_();
    var files = folder.getFiles();
    var images = [];
    while (files.hasNext()) {
      var file = files.next();
      var mime = (file.getMimeType() || '').toLowerCase();
      if (mime.indexOf('image/') !== 0) continue;

      var meta = parseMeta_(file);
      if (meta.approved !== true) continue;

      var category = String(meta.category || 'gallery').toLowerCase();
      if (requestedCategory && category !== requestedCategory) continue;
      if (category === 'lost_and_found' && String(meta.status || '').toLowerCase() !== 'lost') {
        continue;
      }

      images.push(buildPublicItem_(file, meta));
    }
    images.sort(function (a, b) {
      if (requestedCategory === 'lost_and_found') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return (a.day - b.day) || a.createdAt.localeCompare(b.createdAt);
    });
    return jsonOut_({ ok: true, images: images });
  } catch (err) {
    console.error('doGet failed:', err);
    return jsonOut_({ ok: false, error: 'Request failed' });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var action = String(payload.action || '').trim();
    var folder = getGalleryFolder_();

    if (action === 'submit_lost_found') {
      if (!checkSubmitRateLimit_()) {
        return jsonOut_({ ok: false, error: 'Try again later' });
      }
      var statusRaw = String(payload.status || '').trim();
      var status = statusRaw === 'Found' ? 'Found' : (statusRaw === 'Lost' ? 'Lost' : '');
      if (!status) {
        return jsonOut_({ ok: false, error: 'Invalid status' });
      }
      var description = String(payload.description || '').trim();
      var contactName = String(payload.contactName || '').trim();
      var contactPhone = String(payload.contactPhone || '').trim();
      if (!description || description.length > 300) {
        return jsonOut_({ ok: false, error: 'Description must be 1 to 300 characters' });
      }
      if (!contactName || contactName.length > 60) {
        return jsonOut_({ ok: false, error: 'Contact name must be 1 to 60 characters' });
      }
      if (!contactPhone || contactPhone.length > 20 || !/^[0-9 +\-()]+$/.test(contactPhone)) {
        return jsonOut_({ ok: false, error: 'Invalid contact phone' });
      }

      var imgCheck = validateAndDecodeImage_(payload.base64);
      if (imgCheck.error) {
        return jsonOut_({ ok: false, error: imgCheck.error });
      }

      var stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd_HHmmss');
      var rand = Utilities.getUuid().slice(0, 8);
      var fileName = 'LostFound_' + status + '_' + stamp + '_' + rand + '.' + imgCheck.ext;
      var blob = Utilities.newBlob(imgCheck.bytes, imgCheck.mimeType, fileName);
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      file.setDescription(JSON.stringify({
        category: 'lost_and_found',
        approved: false,
        status: status,
        description: description,
        contactName: contactName,
        contactPhone: contactPhone,
      }));

      return jsonOut_({
        ok: true,
        pending: true,
        fileId: file.getId(),
        status: status,
      });
    }

    // All remaining actions require valid Supabase staff token
    if (!verifyStaffToken_(payload.token)) {
      return jsonOut_({ ok: false, error: 'Unauthorized' });
    }

    if (action === 'upload_gallery') {
      var galleryImg = validateAndDecodeImage_(payload.base64);
      if (galleryImg.error) {
        return jsonOut_({ ok: false, error: galleryImg.error });
      }
      var day = Math.min(5, Math.max(1, parseInt(payload.day, 10) || 1));
      var caption = String(payload.caption || '').trim().slice(0, 120);
      var featured = Boolean(payload.featured);

      var gStamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd_HHmmss');
      var gRand = Utilities.getUuid().slice(0, 8);
      var gFileName = 'Day_' + day + '_' + gStamp + '_' + gRand + '.' + galleryImg.ext;
      var gBlob = Utilities.newBlob(galleryImg.bytes, galleryImg.mimeType, gFileName);
      var gFile = folder.createFile(gBlob);
      gFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      gFile.setDescription(JSON.stringify({
        category: 'gallery',
        approved: true,
        day: day,
        caption: caption,
        featured: featured,
      }));

      var gId = gFile.getId();
      return jsonOut_({
        ok: true,
        fileId: gId,
        name: gFile.getName(),
        imageUrl: 'https://lh3.googleusercontent.com/d/' + gId,
        category: 'gallery',
        day: day,
        caption: caption || gFile.getName().replace(/\.[^.]+$/, ''),
        featured: featured,
        approved: true,
      });
    }

    if (action === 'list_admin') {
      var reqCat = payload.category ? String(payload.category).trim().toLowerCase() : '';
      var files = folder.getFiles();
      var list = [];
      while (files.hasNext()) {
        var f = files.next();
        var fMime = (f.getMimeType() || '').toLowerCase();
        if (fMime.indexOf('image/') !== 0) continue;
        var fMeta = parseMeta_(f);
        var fCat = String(fMeta.category || 'gallery').toLowerCase();
        if (reqCat && fCat !== reqCat) continue;
        list.push(buildAdminItem_(f, fMeta));
      }
      list.sort(function (a, b) {
        return b.createdAt.localeCompare(a.createdAt);
      });
      return jsonOut_({ ok: true, images: list });
    }

    if (action === 'approve') {
      var approveFile = getFolderFileById_(folder, payload.fileId);
      if (!approveFile) {
        return jsonOut_({ ok: false, error: 'File not found' });
      }
      var approveMeta = parseMeta_(approveFile);
      approveMeta.approved = true;
      approveFile.setDescription(JSON.stringify(approveMeta));
      return jsonOut_({ ok: true, fileId: approveFile.getId(), approved: true });
    }

    if (action === 'delete') {
      var deleteFile = getFolderFileById_(folder, payload.fileId);
      if (!deleteFile) {
        return jsonOut_({ ok: false, error: 'File not found' });
      }
      deleteFile.setTrashed(true);
      return jsonOut_({ ok: true, fileId: deleteFile.getId(), deleted: true });
    }

    return jsonOut_({ ok: false, error: 'Unsupported action' });
  } catch (err) {
    console.error('doPost failed:', err);
    return jsonOut_({ ok: false, error: 'Request failed' });
  }
}
