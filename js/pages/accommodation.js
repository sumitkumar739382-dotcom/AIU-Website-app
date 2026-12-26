// Accommodation hostels list page renderer — flat editorial layout with EN/HI support
import { clear, el, safeHttpsUrl } from '../utils.js';
import { icon } from '../icons.js';
import { HOSTELS } from '../static-content.js';
import { strings } from '../store.js';
import { createResilientImg, pageBanner, sectionHeader } from './common.js';

export function renderAccommodation(container) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.accommodation_title,
      subtitle: s.accommodation_banner_sub,
      kicker: `${HOSTELS.length} · BHU`,
      image: '/images/img_bhu_hero_banner.webp',
      tone: 'marigold',
    }),
    sectionHeader(s.accommodation_subtitle, '', String(HOSTELS.length)),
    el(
      'div',
      { className: 'editorial-note stack-xs prose-measure' },
      el('p', { className: 'm-0 text-sm', text: s.accommodation_intro }),
      el('p', { className: 'm-0 text-xs muted-text', text: s.accommodation_note }),
    ),
    el(
      'div',
      { className: 'editorial-grid-2' },
      ...HOSTELS.map((h, idx) =>
        el(
          'article',
          { className: 'hostel-item stack-xs' },
          el(
            'div',
            { className: 'hostel-photo-box' },
            createResilientImg({
              src: h.imageUrl,
              alt: h.name,
              width: '800',
              height: '450',
              loading: 'lazy',
              fallbackText: s.hostel_photo_pending,
            }),
          ),
          el('h2', { className: 'card-heading', text: `${idx + 1}. ${h.name}` }),
          el('div', { className: 'text-sm muted-text', text: 'Banaras Hindu University, Varanasi' }),
          safeHttpsUrl(h.mapsUrl)
            ? el(
                'div',
                { className: 'mt-sm' },
                el(
                  'a',
                  {
                    href: safeHttpsUrl(h.mapsUrl),
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    className: 'btn btn-outline btn-sm',
                  },
                  icon('nav', 15),
                  s.open_in_google_maps,
                ),
              )
            : null,
        ),
      ),
    ),
  );
  clear(container);
  container.appendChild(root);
}
