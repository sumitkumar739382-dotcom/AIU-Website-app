// Festival gallery page renderer — editorial grid, Drive loading/error/retry states, resilient images
import { clear, el, getDriveThumbnailUrl } from '../utils.js';
import { formatDay } from '../i18n.js';
import { resolveGalleryImage } from '../static-content.js';
import { fetchDriveImages, getCachedDriveImages } from '../api.js';
import { driveUrl, state, strings } from '../store.js';
import { cardKeyActivate, createResilientImg, openLightbox, pageBanner } from './common.js';

const ui = {
  galleryDay: 0,
  galleryDriveItems: null,
  driveLoading: false,
  driveError: '',
};

export function renderGallery(container, rerender) {
  const s = strings();
  const dUrl = driveUrl();

  const loadDrive = () => {
    if (!dUrl) {
      ui.driveLoading = false;
      ui.driveError = '';
      return;
    }
    ui.driveLoading = true;
    ui.driveError = '';
    fetchDriveImages(dUrl, 'gallery')
      .then((imgs) => {
        ui.galleryDriveItems = imgs.map((im, idx) => ({
          id: `gdrive_${im.fileId}`,
          title: im.caption || im.name || 'Festival Photo',
          caption: im.caption || im.name || '',
          day: Number(im.day || 1),
          imageKey: im.imageUrl,
          order: 1000 + idx,
        }));
        ui.driveLoading = false;
        if (window.location.pathname.startsWith('/gallery')) rerender();
      })
      .catch(() => {
        ui.driveLoading = false;
        ui.driveError = s.gallery_drive_error;
        if (window.location.pathname.startsWith('/gallery')) rerender();
      });
  };

  if (ui.galleryDriveItems === null) {
    ui.galleryDriveItems = getCachedDriveImages('gallery').map((im, idx) => ({
      id: `gdrive_${im.fileId}`,
      title: im.caption || im.name || 'Festival Photo',
      caption: im.caption || im.name || '',
      day: Number(im.day || 1),
      imageKey: im.imageUrl,
      order: 1000 + idx,
    }));
    if (dUrl) loadDrive();
  }

  const seen = new Set(state.gallery.map((g) => resolveGalleryImage(g.imageKey) || g.imageKey));
  const combined = [
    ...state.gallery,
    ...(ui.galleryDriveItems || []).filter((d) => !seen.has(resolveGalleryImage(d.imageKey) || d.imageKey)),
  ];
  const filtered = (ui.galleryDay === 0 ? combined : combined.filter((g) => g.day === ui.galleryDay)).sort(
    (a, b) => a.day - b.day || a.order - b.order,
  );

  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.gallery_title,
      subtitle: s.gallery_banner_sub,
      kicker: s.date_pill,
      image: '/images/img_cultural_music_dance.webp',
      tone: 'teal',
    }),
    dUrl && ui.driveLoading
      ? el('p', { className: 'm-0 text-sm muted-text', 'aria-live': 'polite', text: s.gallery_loading_more })
      : dUrl && ui.driveError
        ? el(
            'div',
            { className: 'inline-alert row-between-wrap', role: 'alert' },
            el('span', { className: 'text-sm flex-1', text: ui.driveError }),
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-outline btn-sm',
                onClick: () => {
                  loadDrive();
                  rerender();
                },
              },
              s.retry_button,
            ),
          )
        : null,
    el(
      'div',
      { className: 'chip-row-scroll', role: 'group', 'aria-label': s.all_days },
      el(
        'button',
        {
          type: 'button',
          className: ui.galleryDay === 0 ? 'chip active' : 'chip',
          'aria-pressed': ui.galleryDay === 0 ? 'true' : 'false',
          onClick: () => {
            ui.galleryDay = 0;
            rerender();
          },
        },
        s.all_days,
      ),
      ...[1, 2, 3, 4, 5].map((day) =>
        el(
          'button',
          {
            type: 'button',
            className: ui.galleryDay === day ? 'chip active' : 'chip',
            'aria-pressed': ui.galleryDay === day ? 'true' : 'false',
            onClick: () => {
              ui.galleryDay = day;
              rerender();
            },
          },
          formatDay(state.prefs.lang, day),
        ),
      ),
    ),
    filtered.length === 0
      ? el(
          'div',
          { className: 'empty-state-flat' },
          el('p', { className: 'm-0 muted-text', text: s.gallery_empty }),
        )
      : el(
          'div',
          { className: 'gallery-grid' },
          ...filtered.map((item) => {
            const fullSrc = resolveGalleryImage(item.imageKey);
            const thumbSrc = getDriveThumbnailUrl(fullSrc, 800);
            const dayLabel = formatDay(state.prefs.lang, item.day);
            const show = () => openLightbox({ badge: dayLabel, imgSrc: fullSrc, title: item.title, caption: item.caption });
            return el(
              'article',
              {
                className: 'gallery-item stack-xs',
                role: 'button',
                tabIndex: 0,
                onClick: show,
                onKeydown: cardKeyActivate(show),
              },
              el(
                'div',
                { className: 'gallery-card-media' },
                createResilientImg({
                  src: thumbSrc,
                  alt: item.title,
                  width: '800',
                  height: '600',
                  loading: 'lazy',
                }),
              ),
              el('div', { className: 'meta-line', text: dayLabel }),
              el('h2', { className: 'card-heading', text: item.title }),
              item.caption ? el('p', { className: 'm-0 text-sm muted-text', text: item.caption }) : null,
            );
          }),
        ),
  );
  clear(container);
  container.appendChild(root);
}
