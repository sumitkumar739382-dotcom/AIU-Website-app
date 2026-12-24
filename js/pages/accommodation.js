// Accommodation hostels list page renderer
import { clear, el, safeHttpsUrl } from '../utils.js';
import { icon } from '../icons.js';
import { HOSTELS } from '../static-content.js';
import { strings } from '../store.js';
import { pageTopBar, sectionHeader } from './common.js';

export function renderAccommodation(container) {
  const s = strings();
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.accommodation_title, false),
    sectionHeader(s.accommodation_subtitle, 'building', String(HOSTELS.length)),
    el(
      'div',
      { className: 'fest-card fest-card-secondary fest-card-pad text-sm stack-xs' },
      el('div', {
        text: 'The following list compiles the 11 BHU hostels identified for the festival. Select Open Google Maps to view each location.',
      }),
      el('div', {
        className: 'muted-text',
        text: 'Note: Map links open Google Maps search results for each hostel name.',
      }),
    ),
    el(
      'div',
      { className: 'grid-2' },
      ...HOSTELS.map((h, idx) =>
        el(
          'article',
          { className: 'fest-card fest-card-pad stack-sm' },
          h.imageUrl
            ? el(
                'div',
                { className: 'hostel-photo-box' },
                el('img', { src: h.imageUrl, alt: h.name, width: '800', height: '400', loading: 'lazy' }),
              )
            : el(
                'div',
                { className: 'fest-media-placeholder' },
                icon('image', 22),
                el('span', { text: 'Hostel photo' }),
              ),
          el('h2', { className: 'card-heading', text: `${idx + 1}. ${h.name}` }),
          el('div', { className: 'text-sm muted-text', text: 'Banaras Hindu University, Varanasi' }),
          safeHttpsUrl(h.mapsUrl)
            ? el(
                'a',
                {
                  href: safeHttpsUrl(h.mapsUrl),
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: 'btn btn-primary btn-full',
                },
                icon('nav', 16),
                'Open Google Maps',
              )
            : null,
        ),
      ),
    ),
  );
  clear(container);
  container.appendChild(root);
}
