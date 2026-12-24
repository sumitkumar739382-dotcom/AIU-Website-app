import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCheck, Megaphone, Pin } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { formatFirestoreDate, StateContainer } from '../components/CommonUI';

export const NoticesPage: React.FC = () => {
  const navigate = useNavigate();
  const { prefs, strings, noticesState, markNoticeRead, markAllNoticesRead } = useFest();
  const [filter, setFilter] = useState<'all' | 'general' | 'event' | 'alert'>('all');

  const hasUnread = useMemo(() => {
    const read = new Set(prefs.readNoticeIds);
    return noticesState.data.some((n) => !read.has(n.id));
  }, [noticesState.data, prefs.readNoticeIds]);

  const filters: Array<{ key: 'all' | 'general' | 'event' | 'alert'; label: string }> = [
    { key: 'all', label: strings.filter_all },
    { key: 'general', label: strings.filter_general },
    { key: 'event', label: strings.filter_event },
    { key: 'alert', label: strings.filter_alert },
  ];

  return (
    <div className="stack-md">
      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="chip-row">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`chip ${filter === f.key ? 'active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {hasUnread && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => markAllNoticesRead(noticesState.data)}
          >
            <CheckCheck size={16} />
            {strings.mark_all_read}
          </button>
        )}
      </div>

      <StateContainer state={noticesState} emptyMessage={strings.notices_publish_soon}>
        {(notices) => {
          const list = filter === 'all' ? notices : notices.filter((n) => n.type.toLowerCase() === filter);
          if (list.length === 0) {
            return (
              <div className="fest-card fest-card-muted fest-card-pad" style={{ textAlign: 'center', padding: 28 }}>
                <p className="muted-text" style={{ margin: 0 }}>{strings.empty_results}</p>
              </div>
            );
          }

          return (
            <div className="stack-sm">
              {list.map((notice) => {
                const isUnread = !prefs.readNoticeIds.includes(notice.id);
                const isAlert = notice.type.toLowerCase() === 'alert';
                return (
                  <article
                    key={notice.id}
                    className={`fest-card fest-card-clickable fest-card-pad stack-sm ${isAlert ? 'fest-card-alert' : ''}`}
                    style={
                      !isAlert && isUnread
                        ? { borderColor: 'color-mix(in srgb, var(--secondary) 70%, transparent)' }
                        : undefined
                    }
                    onClick={() => {
                      markNoticeRead(notice.id);
                      navigate(`/notices/${notice.id}`);
                    }}
                  >
                    <div className="row-between">
                      <div className="row-center" style={{ flexWrap: 'wrap' }}>
                        {isAlert ? (
                          <AlertTriangle size={17} style={{ color: 'var(--alert-crimson)' }} />
                        ) : (
                          <Megaphone size={17} style={{ color: 'var(--primary)' }} />
                        )}
                        <span className={`pill ${isAlert ? 'pill-alert' : 'pill-secondary'}`}>
                          {isAlert ? strings.alert_badge : notice.type.toUpperCase()}
                        </span>
                        {notice.pinned && (
                          <span className="pill pill-primary">
                            <Pin size={11} />
                            {strings.pinned_badge}
                          </span>
                        )}
                      </div>
                      {isUnread && (
                        <span
                          title="Unread"
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: 'var(--bhu-saffron-deep)',
                            display: 'inline-block',
                          }}
                        />
                      )}
                    </div>

                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>{notice.title}</h3>
                    <p className="muted-text" style={{ margin: 0, lineHeight: 1.45 }}>{notice.body}</p>

                    <div className="row-between">
                      <span className="muted-text" style={{ fontSize: '0.78rem' }}>
                        {formatFirestoreDate(notice.createdAt, strings.just_now)}
                      </span>
                      {notice.eventId && (
                        <span className="row-center" style={{ color: 'var(--primary)', fontSize: '0.84rem', fontWeight: 600 }}>
                          {strings.view_details}
                          <ArrowRight size={14} />
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          );
        }}
      </StateContainer>
    </div>
  );
};
