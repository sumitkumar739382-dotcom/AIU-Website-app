// Notices list and notice detail page renderers
import { clear, el, formatDisplayDate, navigate } from '../utils.js';
import { icon } from '../icons.js';
import { markAllNoticesRead, markNoticeRead, state, strings } from '../store.js';
import { cardKeyActivate, pageTopBar } from './common.js';

const ui = {
  noticeFilter: 'all',
};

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

  const root = el(
    'div',
    { className: 'stack-md' },
    el(
      'div',
      { className: 'row-between-wrap' },
      pageTopBar(s.nav_notices, false),
      state.notices.length > 0
        ? el(
            'button',
            {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              onClick: () => {
                markAllNoticesRead();
                rerender();
              },
            },
            icon('check', 15),
            s.mark_all_read,
          )
        : null,
    ),
    el(
      'div',
      { className: 'chip-row', role: 'group', 'aria-label': s.nav_notices },
      ...['all', 'general', 'event', 'alert'].map((f) =>
        el(
          'button',
          {
            type: 'button',
            className: ui.noticeFilter === f ? 'chip active' : 'chip',
            'aria-pressed': ui.noticeFilter === f ? 'true' : 'false',
            onClick: () => {
              ui.noticeFilter = f;
              rerender();
            },
          },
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
          { className: 'editorial-list' },
          ...filtered.map((n) => {
            const unread = !readSet.has(n.id);
            const cls = [
              'editorial-row',
              'editorial-row-clickable',
              'stack-xs',
              n.type === 'alert' ? 'editorial-row-alert' : '',
              unread ? 'editorial-row-unread' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const open = () => {
              markNoticeRead(n.id);
              navigate(`/notices/${encodeURIComponent(n.id)}`);
            };
            const kickers = [
              n.pinned ? s.pinned_badge : '',
              n.type === 'alert' ? s.alert_badge : '',
              formatDisplayDate(n.createdAt, s.just_now),
            ].filter(Boolean);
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
                { className: 'row-center' },
                unread ? el('span', { className: 'unread-dot', 'aria-label': 'Unread' }) : null,
                el('span', {
                  className: n.type === 'alert' ? 'meta-line status-closed' : 'meta-line',
                  text: kickers.join(' · '),
                }),
              ),
              el('h2', { className: 'card-heading', text: n.title }),
              el('p', { className: 'm-0 text-sm muted-text prose-measure', text: n.body.length > 180 ? `${n.body.slice(0, 180)}…` : n.body }),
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
        pageTopBar(s.nav_notices),
        el('div', { className: 'fest-card fest-card-pad empty-state', text: s.empty_results }),
      ),
    );
    return;
  }
  markNoticeRead(notice.id);
  const root = el(
    'div',
    { className: 'stack-md' },
    pageTopBar(s.nav_notices),
    el(
      'article',
      { className: notice.type === 'alert' ? 'editorial-section editorial-row-alert stack-sm' : 'editorial-section stack-sm' },
      el('div', {
        className: notice.type === 'alert' ? 'meta-line status-closed' : 'meta-line',
        text: [
          notice.pinned ? s.pinned_badge : '',
          notice.type === 'alert' ? s.alert_badge : '',
          formatDisplayDate(notice.createdAt, s.just_now),
        ].filter(Boolean).join(' · '),
      }),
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
