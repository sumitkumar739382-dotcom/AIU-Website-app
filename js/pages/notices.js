// Notices list and notice detail page renderers — bold banner, type-coloured cards, and clear Pinned badge
import { clear, el, formatDisplayDate, navigate } from '../utils.js';
import { icon } from '../icons.js';
import { markAllNoticesRead, markNoticeRead, state, strings } from '../store.js';
import { cardKeyActivate, pageBanner } from './common.js';

const ui = {
  noticeFilter: 'all',
};

function noticeTypeMeta(type, s) {
  if (type === 'alert') return { slug: 'alert', icon: 'alert', label: s.notice_type_alert };
  if (type === 'event') return { slug: 'event', icon: 'calendar', label: s.notice_type_event };
  return { slug: 'general', icon: 'megaphone', label: s.notice_type_general };
}

export function renderNotices(container, rerender) {
  const s = strings();
  const readSet = new Set(state.prefs.readNoticeIds);
  const sorted = [...state.notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const tA = a.createdAt ? a.createdAt.getTime() : 0;
    const tB = b.createdAt ? b.createdAt.getTime() : 0;
    return tB - tA;
  });
  const filtered = ui.noticeFilter === 'all' ? sorted : sorted.filter((n) => n.type === ui.noticeFilter);

  const markAllBtn =
    state.notices.length > 0
      ? el(
          'button',
          {
            type: 'button',
            className: 'btn page-banner-btn btn-sm',
            onClick: () => {
              markAllNoticesRead();
              rerender();
            },
          },
          icon('check', 15),
          s.mark_all_read,
        )
      : null;

  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: s.nav_notices,
      subtitle: s.notices_banner_sub,
      kicker: state.notices.length > 0 ? `${state.notices.length} · ${s.date_pill}` : s.date_pill,
      image: '/images/img_theatre_literary_arts.webp',
      tone: 'plum',
      actions: markAllBtn,
    }),
    el(
      'div',
      { className: 'chip-row-scroll', role: 'group', 'aria-label': s.nav_notices },
      ...['all', 'general', 'event', 'alert'].map((f) =>
        el(
          'button',
          {
            type: 'button',
            className: ui.noticeFilter === f ? `chip chip-notice-${f} active` : `chip chip-notice-${f}`,
            'aria-pressed': ui.noticeFilter === f ? 'true' : 'false',
            onClick: () => {
              ui.noticeFilter = f;
              rerender();
            },
          },
          f === 'alert' ? icon('alert', 15) : f === 'event' ? icon('calendar', 15) : f === 'general' ? icon('megaphone', 15) : icon('grid', 15),
          s[`filter_${f}`] || f,
        ),
      ),
    ),
    filtered.length === 0
      ? el(
          'div',
          { className: 'empty-state-flat' },
          el('p', { className: 'muted-text m-0', text: s.notices_publish_soon }),
        )
      : el(
          'div',
          { className: 'notice-cards-list' },
          ...filtered.map((n) => {
            const unread = !readSet.has(n.id);
            const meta = noticeTypeMeta(n.type, s);
            const cls = [
              'notice-card',
              `notice-type-${meta.slug}`,
              n.pinned ? 'notice-card-pinned' : '',
              unread ? 'notice-card-unread' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const open = () => {
              markNoticeRead(n.id);
              navigate(`/notices/${encodeURIComponent(n.id)}`);
            };
            return el(
              'article',
              {
                className: cls,
                role: 'button',
                tabIndex: 0,
                onClick: open,
                onKeydown: cardKeyActivate(open),
              },
              el(
                'div',
                { className: 'notice-card-head' },
                el(
                  'div',
                  { className: 'notice-badges' },
                  n.pinned
                    ? el(
                        'span',
                        { className: 'notice-pinned-badge' },
                        icon('pinTack', 13),
                        el('span', { text: s.pinned_badge }),
                      )
                    : null,
                  el(
                    'span',
                    { className: 'notice-type-kicker' },
                    icon(meta.icon, 14),
                    el('span', { text: meta.label }),
                  ),
                ),
                el(
                  'div',
                  { className: 'row-center' },
                  unread ? el('span', { className: 'unread-dot', 'aria-label': 'Unread' }) : null,
                  el('span', { className: 'meta-line', text: formatDisplayDate(n.createdAt, s.just_now) }),
                ),
              ),
              el('h2', { className: 'notice-card-title', text: n.title }),
              el('p', {
                className: 'm-0 text-sm muted-text prose-measure',
                text: n.body.length > 180 ? `${n.body.slice(0, 180)}…` : n.body,
              }),
              el('span', { className: 'notice-card-cta', text: `${s.view_details} →` }),
            );
          }),
        ),
  );
  clear(container);
  container.appendChild(root);
}

export function renderNoticeDetail(container, noticeId) {
  const s = strings();
  const notice = state.notices.find((n) => n.id === noticeId);
  if (!notice) {
    clear(container);
    container.appendChild(
      el(
        'div',
        { className: 'stack-md' },
        pageBanner({
          title: s.nav_notices,
          subtitle: s.notices_banner_sub,
          image: '/images/img_theatre_literary_arts.webp',
          tone: 'plum',
          showBack: true,
        }),
        el('div', { className: 'fest-card fest-card-pad empty-state', text: s.empty_results }),
      ),
    );
    return;
  }
  markNoticeRead(notice.id);
  const meta = noticeTypeMeta(notice.type, s);
  const root = el(
    'div',
    { className: 'stack-md' },
    pageBanner({
      title: notice.title,
      subtitle: formatDisplayDate(notice.createdAt, s.just_now),
      kicker: [notice.pinned ? s.pinned_badge : '', meta.label].filter(Boolean).join(' · '),
      image: '/images/img_theatre_literary_arts.webp',
      tone: notice.type === 'alert' ? 'maroon' : notice.type === 'event' ? 'teal' : 'plum',
      showBack: true,
    }),
    el(
      'article',
      { className: `notice-card notice-card-static notice-type-${meta.slug}${notice.pinned ? ' notice-card-pinned' : ''}` },
      el(
        'div',
        { className: 'notice-card-head' },
        el(
          'div',
          { className: 'notice-badges' },
          notice.pinned
            ? el(
                'span',
                { className: 'notice-pinned-badge' },
                icon('pinTack', 13),
                el('span', { text: s.pinned_badge }),
              )
            : null,
          el(
            'span',
            { className: 'notice-type-kicker' },
            icon(meta.icon, 14),
            el('span', { text: meta.label }),
          ),
        ),
        el('span', { className: 'meta-line', text: formatDisplayDate(notice.createdAt, s.just_now) }),
      ),
      el('h2', { className: 'card-heading-display', text: notice.title }),
      el('p', { className: 'm-0 pre-wrap leading-relaxed prose-measure', text: notice.body }),
      notice.eventId
        ? el(
            'div',
            { className: 'mt-sm' },
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-primary',
                onClick: () => navigate(`/events/${encodeURIComponent(notice.eventId)}`),
              },
              s.view_linked_event,
            ),
          )
        : null,
    ),
  );
  clear(container);
  container.appendChild(root);
}
