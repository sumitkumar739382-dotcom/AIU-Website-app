import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, PackageSearch, Phone, RefreshCw, Trash2, Upload, User, X } from 'lucide-react';
import { useFest } from '../context/FestContext';
import {
  approve as approveDriveItem,
  fetchImagesFromGoogleDrive,
  getCachedDriveImages,
  getDriveThumbnailUrl,
  listAdmin as listAdminDriveImages,
  remove as removeDriveItem,
  setCachedDriveImages,
  uploadLostAndFoundToGoogleDrive,
  type DriveListImage,
} from '../lib/googleDriveGallery';
import { PageTopBar } from '../components/CommonUI';
import { RoleGuard } from '../types/fest';

function toSafeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^0-9+]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

export const LostAndFoundPage: React.FC = () => {
  const { driveGalleryUrl, staffSession, showMessage } = useFest();
  const isAdmin =
    staffSession.kind === 'authenticated' &&
    RoleGuard.canAccessAdmin(staffSession.role, staffSession.staff.disabled);
  const [items, setItems] = useState<DriveListImage[]>(() => getCachedDriveImages('lost_and_found'));
  const [loading, setLoading] = useState(() => getCachedDriveImages('lost_and_found').length === 0);
  const [error, setError] = useState('');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Lost' | 'Found'>('All');
  const [lightboxItem, setLightboxItem] = useState<DriveListImage | null>(null);
  const [busyId, setBusyId] = useState<string>('');

  const [showUpload, setShowUpload] = useState(false);
  const [status, setStatus] = useState<'Lost' | 'Found'>('Lost');
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');

  const loadItems = useCallback(async () => {
    if (!driveGalleryUrl.trim()) {
      setLoading(false);
      setItems([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const list = isAdmin
        ? await listAdminDriveImages(driveGalleryUrl, 'lost_and_found')
        : await fetchImagesFromGoogleDrive(driveGalleryUrl, 'lost_and_found');
      setItems(list);
      if (!isAdmin) {
        setCachedDriveImages('lost_and_found', list);
      }
    } catch (err) {
      setError((err as Error).message || 'Could not load Lost & Found items.');
    } finally {
      setLoading(false);
    }
  }, [driveGalleryUrl, isAdmin]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const pendingItems = useMemo(
    () => (isAdmin ? items.filter((it) => it.approved !== true) : []),
    [items, isAdmin],
  );

  const filtered = useMemo(() => {
    const approvedList = isAdmin
      ? items.filter((it) => it.approved === true)
      : items.filter((it) => (it.status || 'Lost').toLowerCase() !== 'found');
    if (!isAdmin || filterStatus === 'All') return approvedList;
    return approvedList.filter((it) => (it.status || 'Lost').toLowerCase() === filterStatus.toLowerCase());
  }, [items, filterStatus, isAdmin]);

  const handleApprove = async (fileId: string) => {
    setBusyId(fileId);
    try {
      await approveDriveItem(driveGalleryUrl, fileId);
      setItems((prev) => prev.map((it) => (it.fileId === fileId ? { ...it, approved: true } : it)));
      showMessage('Report approved and published');
    } catch (err) {
      showMessage((err as Error).message || 'Could not approve report');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (fileId: string) => {
    setBusyId(fileId);
    try {
      await removeDriveItem(driveGalleryUrl, fileId);
      setItems((prev) => prev.filter((it) => it.fileId !== fileId));
      if (lightboxItem?.fileId === fileId) setLightboxItem(null);
      showMessage('Report deleted');
    } catch (err) {
      showMessage((err as Error).message || 'Could not delete report');
    } finally {
      setBusyId('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!driveGalleryUrl.trim()) {
      setFormError('Lost & Found submission is currently unavailable.');
      return;
    }
    if (!file) {
      setFormError('Please select a photo.');
      return;
    }
    if (!description.trim() || description.trim().length > 300) {
      setFormError('Description is mandatory (max 300 characters).');
      return;
    }
    if (!contactName.trim() || contactName.trim().length > 60) {
      setFormError('Contact person name is mandatory (max 60 characters).');
      return;
    }
    if (!contactPhone.trim() || contactPhone.trim().length > 20 || !/^[0-9 +\-()]+$/.test(contactPhone.trim())) {
      setFormError('Enter a valid phone number (max 20 characters).');
      return;
    }
    setUploading(true);
    try {
      await uploadLostAndFoundToGoogleDrive(driveGalleryUrl, file, {
        status,
        description,
        contactName,
        contactPhone,
      });
      setShowUpload(false);
      setFile(null);
      setDescription('');
      setContactName('');
      setContactPhone('');
      showMessage('Thank you - your report will appear after organiser review.');
      if (isAdmin) {
        void loadItems();
      }
    } catch (err) {
      setFormError((err as Error).message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const renderPhone = (phone: string, asButton = false) => {
    if (!phone) return null;
    if (isAdmin) {
      const href = toSafeTelHref(phone);
      if (href) {
        return (
          <a
            href={href}
            onClick={(e) => e.stopPropagation()}
            className={asButton ? 'btn btn-primary' : 'row-center'}
            style={asButton ? { alignSelf: 'flex-start' } : { gap: 6, color: 'var(--primary)', fontWeight: 600 }}
          >
            <Phone size={asButton ? 15 : 13} />
            {asButton ? `Call ${phone}` : phone}
          </a>
        );
      }
    }
    return (
      <span className="row-center muted-text" style={{ gap: 6 }}>
        <Phone size={13} />
        {phone}
      </span>
    );
  };

  return (
    <div className="stack-md">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <PageTopBar title="Lost & Found" />
        <div className="row-center" style={{ gap: 8 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => void loadItems()}
            disabled={loading || !driveGalleryUrl.trim()}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowUpload(true)}
            disabled={!driveGalleryUrl.trim()}
          >
            <Upload size={16} />
            Report / Upload Photo
          </button>
        </div>
      </div>

      {!driveGalleryUrl.trim() ? (
        <div className="fest-card fest-card-pad empty-state">
          Lost &amp; Found is currently unavailable.
        </div>
      ) : null}

      {isAdmin && pendingItems.length > 0 && (
        <section className="stack-sm">
          <h3 className="card-title" style={{ margin: 0 }}>
            Pending review ({pendingItems.length})
          </h3>
          <div className="gallery-grid">
            {pendingItems.map((item) => (
              <article key={item.fileId} className="fest-card gallery-card">
                <div className="gallery-card-media" onClick={() => setLightboxItem(item)}>
                  <img src={getDriveThumbnailUrl(item.imageUrl, 800)} alt={item.description || item.name} loading="lazy" />
                  <span className="pill gallery-day-badge pill-saffron-solid">
                    Pending • {item.status || 'Lost'}
                  </span>
                </div>
                <div className="fest-card-pad stack-xs">
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {item.description || item.caption || item.name}
                  </div>
                  {item.contactName && (
                    <div className="muted-text row-center" style={{ gap: 6, fontSize: '0.84rem' }}>
                      <User size={13} />
                      {item.contactName}
                    </div>
                  )}
                  {item.contactPhone && (
                    <div style={{ fontSize: '0.84rem' }}>{renderPhone(item.contactPhone)}</div>
                  )}
                  <div className="row-center" style={{ gap: 8, marginTop: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busyId === item.fileId}
                      onClick={() => void handleApprove(item.fileId)}
                    >
                      <Check size={14} />
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={busyId === item.fileId}
                      onClick={() => void handleDelete(item.fileId)}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {isAdmin && (
        <div className="chips-row">
          {(['All', 'Lost', 'Found'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={`filter-chip ${filterStatus === tab ? 'active' : ''}`}
              onClick={() => setFilterStatus(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="fest-card fest-card-pad empty-state">Loading Lost &amp; Found items…</div>
      ) : error ? (
        <div className="fest-card fest-card-alert fest-card-pad">{error}</div>
      ) : filtered.length === 0 ? (
        <div className="fest-card fest-card-pad empty-state">
          <PackageSearch size={28} style={{ margin: '0 auto 8px', color: 'var(--primary)' }} />
          <p style={{ margin: 0 }}>No Lost &amp; Found items reported yet. Tap &ldquo;Report / Upload Photo&rdquo; to post one.</p>
        </div>
      ) : (
        <div className="gallery-grid">
          {filtered.map((item) => {
            const isFound = (item.status || 'Lost').toLowerCase() === 'found';
            return (
              <article
                key={item.fileId}
                className="fest-card fest-card-clickable gallery-card"
                onClick={() => setLightboxItem(item)}
              >
                <div className="gallery-card-media">
                  <img src={getDriveThumbnailUrl(item.imageUrl, 800)} alt={item.description || item.name} loading="lazy" />
                  <span
                    className={`pill gallery-day-badge ${isFound ? 'pill-saffron-solid' : 'pill-alert'}`}
                  >
                    {item.status || 'Lost'}
                  </span>
                </div>
                <div className="fest-card-pad stack-xs">
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {item.description || item.caption || item.name}
                  </div>
                  {(isAdmin && item.contactName) || item.contactPhone ? (
                    <div className="muted-text" style={{ fontSize: '0.84rem', display: 'grid', gap: 2 }}>
                      {isAdmin && item.contactName && (
                        <span className="row-center" style={{ gap: 6 }}>
                          <User size={13} />
                          {item.contactName}
                        </span>
                      )}
                      {item.contactPhone && renderPhone(item.contactPhone)}
                    </div>
                  ) : null}
                  {isAdmin && (
                    <div className="row-center" style={{ gap: 8, marginTop: 4 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={busyId === item.fileId}
                        onClick={() => void handleDelete(item.fileId)}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {lightboxItem && (
        <div className="modal-backdrop" onClick={() => setLightboxItem(null)}>
          <div className="fest-card modal-card gallery-lightbox" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <span className="pill pill-saffron-solid">{lightboxItem.status || 'Lost'}</span>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setLightboxItem(null)}>
                <X size={20} />
              </button>
            </div>
            <img
              src={lightboxItem.imageUrl}
              alt={lightboxItem.description || lightboxItem.name}
              style={{ width: '100%', maxHeight: '60vh', objectFit: 'cover', borderRadius: 12 }}
            />
            <div className="stack-xs">
              <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
                {lightboxItem.description || lightboxItem.caption}
              </div>
              {isAdmin && lightboxItem.contactName && (
                <div className="muted-text" style={{ fontSize: '0.88rem' }}>
                  Contact: {lightboxItem.contactName}
                </div>
              )}
              {lightboxItem.contactPhone && renderPhone(lightboxItem.contactPhone, isAdmin)}
            </div>
          </div>
        </div>
      )}

      {showUpload && (
        <div className="modal-backdrop" onClick={() => setShowUpload(false)}>
          <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <h3 style={{ margin: 0 }}>Report Lost &amp; Found Item</h3>
            <div>
              <label className="field-label">Status *</label>
              <div className="chips-row">
                {(['Lost', 'Found'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`filter-chip ${status === s ? 'active' : ''}`}
                    onClick={() => setStatus(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="field-label">Upload Photo *</label>
              <input
                type="file"
                accept="image/*"
                className="input-field"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
            </div>
            <div>
              <label className="field-label">Description (Mandatory, max 300 chars) *</label>
              <textarea
                className="input-field"
                rows={3}
                maxLength={300}
                placeholder="Describe the item, where it was lost/found, colour, etc."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label">Contact Person Name (Mandatory, max 60 chars) *</label>
              <input
                className="input-field"
                maxLength={60}
                placeholder="Your full name"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label">Contact Phone (Mandatory, max 20 chars) *</label>
              <input
                className="input-field"
                maxLength={20}
                placeholder="Phone number"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                required
              />
            </div>
            {formError && (
              <div style={{ color: 'var(--alert-crimson)', fontSize: '0.84rem' }}>{formError}</div>
            )}
            <div className="row-between">
              <button type="button" className="btn btn-outline" onClick={() => setShowUpload(false)}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={uploading || !file || !description.trim() || !contactName.trim() || !contactPhone.trim()}
              >
                {uploading ? 'Uploading…' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
