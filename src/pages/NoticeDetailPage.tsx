import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { formatFirestoreDate, PageTopBar } from '../components/CommonUI';

export const NoticeDetailPage: React.FC = () => {
  const { noticeId = '' } = useParams();
  const navigate = useNavigate();
  const { strings, noticesState } = useFest();

  const notice = noticesState.data.find((n) => n.id === noticeId);

  if (noticesState.status === 'loading' && !notice) {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.nav_notices} />
        <div className="fest-card fest-card-pad" style={{ textAlign: 'center', padding: 32 }}>
          <p className="muted-text">{strings.loading_data}</p>
        </div>
      </div>
    );
  }

  if (!notice) {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.nav_notices} />
        <div className="fest-card fest-card-pad stack-sm" style={{ textAlign: 'center', padding: 32 }}>
          <h3 style={{ margin: 0 }}>{strings.something_went_wrong}</h3>
          <p className="muted-text" style={{ margin: 0 }}>{strings.error_boundary_desc}</p>
          <div>
            <button type="button" className="btn btn-primary" onClick={() => navigate(-1)}>
              {strings.go_back}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isAlert = notice.type.toLowerCase() === 'alert';

  return (
    <div className="stack-md">
      <PageTopBar title={strings.nav_notices} />

      <div className="row-center">
        <span className={`pill ${isAlert ? 'pill-alert' : 'pill-secondary'}`}>
          {isAlert ? strings.alert_badge : notice.type.toUpperCase()}
        </span>
        <span className="muted-text" style={{ fontSize: '0.84rem' }}>
          {formatFirestoreDate(notice.createdAt, strings.just_now)}
        </span>
      </div>

      <h1 className="font-display" style={{ margin: 0, fontSize: '1.6rem' }}>{notice.title}</h1>

      <div className="fest-card fest-card-pad">
        <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{notice.body}</p>
      </div>

      {notice.eventId && (
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={() => navigate(`/events/${notice.eventId}`)}
        >
          <Calendar size={17} />
          {strings.view_linked_event}
        </button>
      )}
    </div>
  );
};
