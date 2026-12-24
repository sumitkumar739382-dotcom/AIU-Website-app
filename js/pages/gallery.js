// Festival gallery page renderer
import { clear, el, getDriveThumbnailUrl } from '../utils.js';
import { formatDay } from '../i18n.js';
import { icon } from '../icons.js';
import { resolveGalleryImage } from '../static-content.js';
import { fetchDriveImages, getCachedDriveImages } from '../api.js';
import { driveUrl, state, strings } from '../store.js';
import { cardKeyActivate, openLightbox, pageTopBar } from './common.js';

const ui = {
  galleryDay: 0,
  galleryDriveItems: null,
};

export function renderGallery(container, rerender) {
  const s = strings();
  const dUrl = driveUrl();

  if (ui.galleryDriveItems === null) {
    ui.galleryDriveItems = getCachedDriveImages('gallery').map((im, idx) => ({
      id: `gdrive_${im.fileId}`,
      title: im.caption || im.name || 'Festival Photo',
      caption: im.caption || im.name || '',
      day: Number(im.day || 1),
      imageKey: im.imageUrl,
      order: 1000 + idx,
    }));
    if (dUrl) {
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
          if (window.location.pathname.startsWith('/gallery')) rerender();
        })
        .catch(() => {});
    }
  }

  const seen = new Set(state.gallery.map((g) => g.imageKey));
  const combined = [
    ...state.gallery,
    ...(ui.galleryDriveItems || []).filter((d) => !seen.has(d.imageKey)),
  ];
  const filtered = (ui.galleryDay === 0 ? combined : combined.filter((g) => g.day === ui.galleryDay)).sort(
    (a, b) => a.day - b.day || a.order - b.order,
  );

  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.gallery_title, false),
    !dUrl
      ? el('div', { className: 'fest-card fest-card-secondary fest-card-pad text-sm', text: s.gallery_unconfigured })
      : null,
    el(
      'div',
      { className: 'chip-row' },
      el(
        'button',
        {
          type: 'button',
          className: ui.galleryDay === 0 ? 'chip active' : 'chip',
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
          { className: 'fest-card fest-card-pad empty-state stack-xs' },
          icon('image', 28, 'text-primary'),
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
                className: 'fest-card fest-card-clickable gallery-card',
                role: 'button',
                tabIndex: 0,
                onClick: show,
                onKeydown: cardKeyActivate(show),
              },
              el(
                'div',
                { className: 'gallery-card-media' },
                el('img', {
                  src: thumbSrc,
                  alt: item.title,
                  width: '800',
                  height: '600',
                  loading: 'lazy',
                }),
                el('span', { className: 'pill pill-saffron-solid gallery-day-badge', text: dayLabel }),
              ),
              el(
                'div',
                { className: 'fest-card-pad stack-xs' },
                el('div', { className: 'font-bold', text: item.title }),
                item.caption ? el('div', { className: 'text-sm muted-text', text: item.caption }) : null,
              ),
            );
          }),
        ),
  );
  clear(container);
  container.appendChild(root);
}
