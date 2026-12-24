import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BellRing,
  BookmarkCheck,
  Bug,
  CalendarPlus,
  Info,
  LogOut,
  Shield,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useFest } from '../context/FestContext';
import { APP_VERSION_CODE, APP_VERSION_NAME, formatAboutBody, formatDay } from '../i18n/strings';
import { downloadEventIcs, PageTopBar, SectionHeader } from '../components/CommonUI';

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    prefs,
    strings,
    eventsState,
    venuesState,
    contingentsState,
    staffSession,
    setLanguage,
    setMyContingent,
    toggleSavedEvent,
    signOutStaff,
  } = useFest();

  const [showContingentModal, setShowContingentModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const venueMap = useMemo(() => new Map(venuesState.data.map((v) => [v.id, v])), [venuesState.data]);
  const savedEvents = useMemo(
    () => eventsState.data.filter((e) => prefs.savedEventIds.includes(e.id)),
    [eventsState.data, prefs.savedEventIds],
  );
  const myContingent = contingentsState.data.find((c) => c.id === prefs.myContingentId);

  const reportHref = useMemo(() => {
    const body = [
      'Please describe the problem:',
      '',
      '',
      `App version: ${APP_VERSION_NAME} (${APP_VERSION_CODE})`,
      `Platform: Web (${navigator.platform || 'Browser'})`,
      `Browser: ${navigator.userAgent}`,
    ].join('\n');
    return `mailto:ambujsingh.sci.2024@bhu.ac.in?cc=${encodeURIComponent(
      'sumitkumar.sci.2024@bhu.ac.in',
    )}&subject=${encodeURIComponent(
      'Kashi Yuva Mahotsav - Problem report',
    )}&body=${encodeURIComponent(body)}`;
  }, []);

  return (
    <div className="stack-md">
      <PageTopBar title={strings.settings_title} />

      <SectionHeader
        title={strings.my_schedule_title}
        icon={<BookmarkCheck size={18} />}
        trailing={savedEvents.length > 0 ? `${savedEvents.length}` : undefined}
      />

      {savedEvents.length === 0 ? (
        <div className="fest-card fest-card-muted fest-card-pad">
          <p className="muted-text" style={{ margin: 0 }}>{strings.no_saved_events}</p>
        </div>
      ) : (
        <div className="stack-sm">
          {savedEvents.map((ev) => {
            const venueName = venueMap.get(ev.venueId)?.name || ev.venueId || strings.to_be_announced;
            const subtitle =
              ev.day > 0
                ? `${formatDay(prefs.languageCode, ev.day)} • ${ev.startTime || strings.to_be_announced} • ${venueName}`
                : `${strings.schedule_publish_soon} • ${venueName}`;
            return (
              <div
                key={ev.id}
                className="fest-card fest-card-clickable fest-card-pad row-between"
                onClick={() => navigate(`/events/${ev.id}`)}
              >
                <div className="stack-sm" style={{ gap: 4, minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{ev.title}</div>
                  <div className="muted-text" style={{ fontSize: '0.84rem' }}>{subtitle}</div>
                  <div className="row-center" style={{ color: 'var(--secondary)', fontSize: '0.78rem', fontWeight: 600 }}>
                    <BellRing size={13} />
                    <span>{strings.reminder_set_msg}</span>
                  </div>
                </div>
                <div className="row-center" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Download calendar (.ics)"
                    onClick={() => downloadEventIcs(ev, venueName)}
                  >
                    <CalendarPlus size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Remove from schedule"
                    onClick={() => toggleSavedEvent(ev, venueName)}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preferences Card */}
      <div className="fest-card fest-card-pad stack-md">
        <div className="stack-sm">
          <div style={{ fontWeight: 700 }}>{strings.language_setting}</div>
          <div className="chip-row">
            <button
              type="button"
              className={`chip ${prefs.languageCode === 'en' ? 'active' : ''}`}
              onClick={() => setLanguage('en')}
            >
              English
            </button>
            <button
              type="button"
              className={`chip ${prefs.languageCode === 'hi' ? 'active' : ''}`}
              onClick={() => setLanguage('hi')}
            >
              हिन्दी
            </button>
          </div>
        </div>

        <div className="divider" />

        <div className="stack-sm">
          <div style={{ fontWeight: 700 }}>{strings.contingent_setting}</div>
          <button
            type="button"
            className="btn btn-outline btn-full"
            onClick={() => setShowContingentModal(true)}
          >
            {myContingent ? myContingent.universityName : strings.not_selected}
          </button>
        </div>
      </div>

      {/* About, Privacy, Report */}
      <div className="fest-card fest-card-pad stack-sm">
        <button
          type="button"
          className="btn btn-ghost"
          style={{ justifyContent: 'flex-start' }}
          onClick={() => setShowAboutModal(true)}
        >
          <Info size={18} />
          <div style={{ textAlign: 'left' }}>
            <div>{strings.about_title}</div>
            <div className="muted-text" style={{ fontSize: '0.78rem' }}>
              Kashi Yuva Mahotsav 2027 • 06th-10th Jan 2027 • v{APP_VERSION_NAME}
            </div>
          </div>
        </button>
        <div className="divider" />
        <button
          type="button"
          className="btn btn-ghost"
          style={{ justifyContent: 'flex-start' }}
          onClick={() => setShowPrivacyModal(true)}
        >
          <Shield size={18} />
          {strings.privacy_policy_title}
        </button>
        <div className="divider" />
        <a href={reportHref} className="btn btn-ghost" style={{ justifyContent: 'flex-start' }}>
          <Bug size={18} />
          {strings.report_problem_title}
        </a>
      </div>

      {/* Staff Portal */}
      <div className="fest-card fest-card-pad stack-sm">
        <div className="row-center" style={{ fontWeight: 700 }}>
          <ShieldCheck size={18} style={{ color: 'var(--primary)' }} />
          <span>{strings.staff_login_title}</span>
        </div>
        {staffSession.kind === 'authenticated' ? (
          <>
            <div className="muted-text" style={{ fontSize: '0.88rem' }}>
              Signed in as {staffSession.staff.displayName} ({staffSession.staff.userId} • {staffSession.role})
            </div>
            <div className="grid-2">
              <button type="button" className="btn btn-primary btn-full" onClick={() => navigate('/admin')}>
                {strings.tile_admin}
              </button>
              <button type="button" className="btn btn-outline btn-full" onClick={signOutStaff}>
                <LogOut size={16} />
                {strings.logout_button}
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="btn btn-outline btn-full" onClick={() => navigate('/staff-login')}>
            {strings.staff_login_link}
          </button>
        )}
      </div>

      {showContingentModal && (
        <div className="modal-backdrop" onClick={() => setShowContingentModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>{strings.contingent_setting}</h3>
            <div className="stack-sm">
              <button
                type="button"
                className="btn btn-outline btn-full"
                onClick={() => {
                  setMyContingent(null);
                  setShowContingentModal(false);
                }}
              >
                {strings.not_selected}
              </button>
              {contingentsState.data.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`btn ${c.id === prefs.myContingentId ? 'btn-primary' : 'btn-outline'} btn-full`}
                  onClick={() => {
                    setMyContingent(c.id);
                    setShowContingentModal(false);
                  }}
                >
                  {c.universityName} ({c.state})
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-ghost" onClick={() => setShowContingentModal(false)}>
              {strings.close_button}
            </button>
          </div>
        </div>
      )}

      {showAboutModal && (
        <div className="modal-backdrop" onClick={() => setShowAboutModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>{strings.about_title}</h3>
            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.5 }}>
              {formatAboutBody(prefs.languageCode)}
            </pre>
            <button type="button" className="btn btn-primary" onClick={() => setShowAboutModal(false)}>
              {strings.ok_button}
            </button>
          </div>
        </div>
      )}

      {showPrivacyModal && (
        <div className="modal-backdrop" onClick={() => setShowPrivacyModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>{strings.privacy_policy_title}</h3>
            <div style={{ overflowY: 'auto', flex: '1 1 auto', paddingRight: 4 }}>
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.55, fontSize: '0.92rem' }}>
                {strings.privacy_policy_body}
              </pre>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setShowPrivacyModal(false)}>
              {strings.ok_button}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
