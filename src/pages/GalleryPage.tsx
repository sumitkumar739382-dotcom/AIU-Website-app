import React, { useEffect, useMemo, useState } from 'react';
import { Images, Upload, X } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { formatDay } from '../i18n/strings';
import { insertGalleryImage } from '../lib/festRepository';
import {
  fetchImagesFromGoogleDrive,
  getCachedDriveImages,
  getDriveThumbnailUrl,
  type DriveListImage,
} from '../lib/googleDriveGallery';
import { PageTopBar, StateContainer } from '../components/CommonUI';
import { RoleGuard, type GalleryItem } from '../types/fest';
import { GalleryDriveUploadModal } from './AdminDialogs';

export function resolveGalleryImage(imageKey: string): string {
  if (/^https?:\/\//i.test(imageKey) || imageKey.startsWith('/')) {
    return imageKey;
  }
  switch (imageKey) {
    case 'cultural_music':
      return '/images/img_cultural_music_dance.jpg';
    case 'theatre_arts':
      return '/images/img_theatre_literary_arts.jpg';
    case 'campus_map':
      return '/images/img_bhu_campus_map.jpg';
    case 'bhu_hero':
    default:
      return '/images/img_bhu_hero_banner.jpg';
  }
}

export const GalleryPage: React.FC = () => {
  const { prefs, strings, galleryState, driveGalleryUrl, staffSession, showMessage } = useFest();
  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [driveItems, setDriveItems] = useState<GalleryItem[]>(() =>
    getCachedDriveImages('gallery').map((im: DriveListImage, idx: number) => ({
      id: `gdrive_${im.fileId}`,
      title: im.caption || im.name,
      caption: im.caption || im.name,
      day: im.day || 1,
      imageKey: im.imageUrl,
      featured: Boolean(im.featured),
      order: 1000 + idx,
    })),
  );
  const [showUploadModal, setShowUploadModal] = useState(false);

  const canUpload =
    staffSession.kind === 'authenticated' &&
    RoleGuard.canManageFestivalContent(staffSession.role, staffSession.staff.disabled);

  useEffect(() => {
    if (!driveGalleryUrl.trim()) {
      setDriveItems([]);
      return;
    }
    let cancelled = false;
    fetchImagesFromGoogleDrive(driveGalleryUrl, 'gallery')
      .then((imgs) => {
        if (cancelled) return;
        setDriveItems(
          imgs.map((im, idx) => ({
            id: `gdrive_${im.fileId}`,
            title: im.caption || im.name,
            caption: im.caption || im.name,
            day: im.day || 1,
            imageKey: im.imageUrl,
            featured: Boolean(im.featured),
            order: 1000 + idx,
          })),
        );
      })
      .catch(() => {
        // Keep Supabase / bundled gallery items if Drive fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, [driveGalleryUrl]);

  const combinedGallery = useMemo(() => {
    const existingUrls = new Set(galleryState.data.map((g) => g.imageKey));
    const extraDrive = driveItems.filter((d) => !existingUrls.has(d.imageKey));
    return [...galleryState.data, ...extraDrive];
  }, [galleryState.data, driveItems]);

  const days = useMemo(() => {
    const set = new Set<number>([1, 2, 3, 4, 5]);
    combinedGallery.forEach((g) => {
      if (g.day > 0) set.add(g.day);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [combinedGallery]);

  const filtered = useMemo(() => {
    const list =
      selectedDay === 0
        ? combinedGallery
        : combinedGallery.filter((g) => g.day === selectedDay);
    return [...list].sort((a, b) => a.day - b.day || a.order - b.order);
  }, [combinedGallery, selectedDay]);

  return (
    <div className="stack-md">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <PageTopBar title={strings.gallery_title} />
        {canUpload && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowUploadModal(true)}
          >
            <Upload size={16} />
            Upload to Google Drive
          </button>
        )}
      </div>

      <div className="chips-row">
        <button
          type="button"
          className={`filter-chip ${selectedDay === 0 ? 'active' : ''}`}
          onClick={() => setSelectedDay(0)}
        >
          {strings.all_days}
        </button>
        {days.map((day) => (
          <button
            key={day}
            type="button"
            className={`filter-chip ${selectedDay === day ? 'active' : ''}`}
            onClick={() => setSelectedDay(day)}
          >
            {formatDay(prefs.languageCode, day)}
          </button>
        ))}
      </div>

      <StateContainer state={galleryState} emptyMessage={strings.gallery_empty}>
        {() =>
          filtered.length === 0 ? (
            <div className="fest-card fest-card-pad empty-state">
              <Images size={26} style={{ margin: '0 auto 8px', color: 'var(--primary)' }} />
              <p style={{ margin: 0 }}>{strings.gallery_empty}</p>
            </div>
          ) : (
            <div className="gallery-grid">
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className="fest-card fest-card-clickable gallery-card"
                  onClick={() => setLightboxItem(item)}
                >
                  <div className="gallery-card-media">
                    <img src={getDriveThumbnailUrl(resolveGalleryImage(item.imageKey), 800)} alt={item.title} loading="lazy" />
                    <span className="pill pill-saffron-solid gallery-day-badge">
                      {formatDay(prefs.languageCode, item.day)}
                    </span>
                  </div>
                  <div className="fest-card-pad stack-xs">
                    <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{item.title}</div>
                    {item.caption ? (
                      <div className="muted-text" style={{ fontSize: '0.84rem' }}>
                        {item.caption}
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )
        }
      </StateContainer>

      {lightboxItem && (
        <div className="modal-backdrop" onClick={() => setLightboxItem(null)}>
          <div
            className="fest-card modal-card gallery-lightbox"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row-between">
              <span className="pill pill-saffron-solid">
                {formatDay(prefs.languageCode, lightboxItem.day)}
              </span>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setLightboxItem(null)}
              >
                <X size={20} />
              </button>
            </div>
            <img
              src={resolveGalleryImage(lightboxItem.imageKey)}
              alt={lightboxItem.title}
              style={{ width: '100%', maxHeight: '62vh', objectFit: 'cover', borderRadius: 12 }}
            />
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.05rem' }}>{lightboxItem.title}</h3>
              {lightboxItem.caption ? (
                <p className="muted-text" style={{ margin: 0, fontSize: '0.88rem' }}>
                  {lightboxItem.caption}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {showUploadModal && (
        <GalleryDriveUploadModal
          driveUrl={driveGalleryUrl}
          onClose={() => setShowUploadModal(false)}
          onUploaded={async (payload) => {
            await insertGalleryImage(payload);
            showMessage('Uploaded to Google Drive & added to Gallery');
          }}
        />
      )}
    </div>
  );
};
