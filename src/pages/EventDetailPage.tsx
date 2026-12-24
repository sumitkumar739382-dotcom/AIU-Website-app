import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BellRing,
  BookmarkCheck,
  CalendarPlus,
  ChevronRight,
  Clock,
  Gavel,
  ListChecks,
  MapPin,
  Navigation,
  User,
} from 'lucide-react';
import { useFest } from '../context/FestContext';
import { formatDay, formatDuration, formatSlots } from '../i18n/strings';
import { observePerformers } from '../lib/festRepository';
import type { Performer } from '../types/fest';
import {
  CategoryBadge,
  downloadEventIcs,
  formatBrochureTiming,
  getCategoryImage,
  LiveStatusBadge,
  PageTopBar,
  SectionHeader,
} from '../components/CommonUI';
import { safeHttpsUrl } from '../lib/urlSafety';

export const EventDetailPage: React.FC = () => {
  const { eventId = '' } = useParams();
  const navigate = useNavigate();
  const { prefs, strings, eventsState, venuesState, toggleSavedEvent } = useFest();
  const [performers, setPerformers] = useState<Performer[]>([]);

  useEffect(() => {
    if (!eventId) return;
    return observePerformers(eventId, setPerformers);
  }, [eventId]);

  const event = eventsState.data.find((e) => e.id === eventId);
  const venue = venuesState.data.find((v) => v.id === event?.venueId);
  const isSaved = prefs.savedEventIds.includes(eventId);

  if (eventsState.status === 'loading' && !event) {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.nav_events} />
        <div className="fest-card fest-card-pad" style={{ textAlign: 'center', padding: 32 }}>
          <p className="muted-text">{strings.loading_data}</p>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.nav_events} />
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

  const venueName = venue?.name || strings.to_be_announced;
  const schedulePill =
    event.day > 0
      ? `${formatDay(prefs.languageCode, event.day)} • ${event.startTime || strings.to_be_announced}`
      : strings.schedule_publish_soon;
  const durationPill =
    event.durationMin > 0
      ? formatDuration(prefs.languageCode, event.durationMin)
      : event.minMinutes != null || event.maxMinutes != null
        ? formatBrochureTiming(event)
        : strings.to_be_announced;
  const howToReach =
    venue?.howToReach ||
    venue?.directions?.[0]?.steps?.join(' • ') ||
    strings.to_be_announced;

  return (
    <div className="stack-md">
      <PageTopBar title={event.category || strings.nav_events} />

      <img
        src={getCategoryImage(event.category)}
        alt={event.title}
        style={{ width: '100%', height: 210, objectFit: 'cover', borderRadius: 16, border: '1px solid var(--border)' }}
      />

      <div className="stack-sm">
        <div className="chip-row">
          <CategoryBadge category={event.category} />
          <span className="pill pill-primary">{schedulePill}</span>
          <span className="pill pill-neutral">{durationPill}</span>
        </div>

        <h1 className="font-display" style={{ margin: 0, fontSize: '1.65rem' }}>{event.title}</h1>
        {event.hindiName && (
          <div style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '1.05rem' }}>{event.hindiName}</div>
        )}
        <div className="row-center muted-text" style={{ fontWeight: 600 }}>
          <MapPin size={17} style={{ color: 'var(--primary)' }} />
          <span>
            {strings.venue_heading}: {venueName}
          </span>
        </div>
      </div>

      {event.maxTotal && event.maxTotal > 0 ? (
        <div className="fest-card fest-card-primary fest-card-pad stack-sm">
          <SectionHeader title="Participation & Timing" icon={<Clock size={18} />} />
          <div>
            Participants: max {event.maxParticipants} • Accompanists: max {event.maxAccompanists} • Total limit:{' '}
            {event.maxTotal}
          </div>
          <div className="muted-text" style={{ fontSize: '0.86rem' }}>
            Entries per university: {event.entriesPerUniversity}
          </div>
          <div className="muted-text" style={{ fontSize: '0.86rem' }}>
            Performance time:{' '}
            {event.minMinutes != null && event.maxMinutes != null
              ? `${event.minMinutes}–${event.maxMinutes} mins`
              : event.maxMinutes != null
                ? `Up to ${event.maxMinutes} mins`
                : strings.to_be_announced}{' '}
            • Stage setup: {event.setupMinutes ? `${event.setupMinutes} min` : 'None'}
          </div>
        </div>
      ) : null}

      {/* Program Schedule */}
      <section className="stack-sm">
        <SectionHeader
          title={strings.program_schedule_heading}
          icon={<Clock size={18} />}
          trailing={performers.length > 0 ? formatSlots(prefs.languageCode, performers.length) : undefined}
        />
        {performers.length === 0 ? (
          <div className="fest-card fest-card-muted fest-card-pad">
            <span className="muted-text">{strings.to_be_announced}</span>
          </div>
        ) : (
          <div className="stack-sm">
            {performers.map((p) => {
              const isLive = p.status.toLowerCase() === 'live';
              const isDone = p.status.toLowerCase() === 'done';
              const statusLabel = isLive ? strings.status_live : isDone ? strings.status_done : strings.status_upcoming;
              const statusColor = isLive
                ? 'var(--status-progress)'
                : isDone
                  ? 'var(--status-open)'
                  : 'var(--primary)';
              return (
                <div
                  key={p.id}
                  className={`fest-card fest-card-pad ${isLive ? 'fest-card-secondary' : ''}`}
                  style={isLive ? { borderColor: 'var(--bhu-saffron)' } : undefined}
                >
                  <div className="row-between">
                    <div className="row-center" style={{ minWidth: 0 }}>
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          background: isLive ? 'var(--bhu-saffron-deep)' : 'var(--primary-container)',
                          color: isLive ? '#fff' : 'var(--on-primary-container)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {p.order}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700 }}>{p.name || 'Participant'}</div>
                        <div className="muted-text" style={{ fontSize: '0.84rem' }}>
                          {p.university} {p.startTime ? `• ${p.startTime}${p.endTime ? `–${p.endTime}` : ''}` : ''}
                        </div>
                      </div>
                    </div>
                    <span
                      className="pill"
                      style={{
                        color: statusColor,
                        background: `color-mix(in srgb, ${statusColor} 14%, transparent)`,
                        border: `1px solid color-mix(in srgb, ${statusColor} 45%, transparent)`,
                      }}
                    >
                      {statusLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Venue & Map */}
      <section className="fest-card fest-card-pad stack-sm">
        <SectionHeader title={strings.venue_and_map_heading} icon={<MapPin size={18} />} />
        <div className="fest-card" style={{ overflow: 'hidden' }}>
          <iframe
            title={venue?.name || 'BHU Venue Map'}
            src={`https://maps.google.com/maps?q=${encodeURIComponent(
              venue ? `${venue.name}, Banaras Hindu University, Varanasi` : 'Banaras Hindu University, Varanasi',
            )}&z=16&output=embed`}
            style={{ width: '100%', height: 280, border: 0, display: 'block' }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <div
          className={venue ? 'fest-card-clickable' : ''}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0' }}
          onClick={() => venue && navigate(`/venues/${venue.id}`)}
        >
          <div>
            <div style={{ fontWeight: 700 }}>{venueName}</div>
            <div className="muted-text" style={{ fontSize: '0.85rem' }}>
              {strings.how_to_reach_heading}: {howToReach}
            </div>
          </div>
          {venue && (
            <div className="row-center">
              {venue.liveStatus && <LiveStatusBadge status={venue.liveStatus} />}
              <ChevronRight size={18} className="muted-text" />
            </div>
          )}
        </div>
        {venue && (venue.mapsUrl || venue.hasCoordinates !== false) ? (
          <a
            href={safeHttpsUrl(
              venue.mapsUrl ||
                `https://www.google.com/maps/dir/?api=1&destination=${venue.lat},${venue.lng}&travelmode=walking`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-full"
          >
            <Navigation size={16} />
            {strings.get_directions_google_maps}
          </a>
        ) : (
          <button type="button" className="btn btn-outline btn-full" disabled>
            <Navigation size={16} />
            Venue coordinates: {strings.to_be_announced}
          </button>
        )}
      </section>

      {/* Rules & Judging */}
      <div className="fest-card fest-card-pad stack-sm">
        <SectionHeader title={strings.rules_heading} icon={<ListChecks size={18} />} />
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.55 }}>
          {event.rules || strings.to_be_announced}
        </pre>
      </div>

      <div className="fest-card fest-card-pad stack-sm">
        <SectionHeader title={strings.judging_heading} icon={<Gavel size={18} />} />
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.55 }}>
          {event.judgingCriteria || strings.to_be_announced}
        </pre>
      </div>

      {/* Venue Coordinator (Name Only) */}
      <div className="fest-card fest-card-pad">
        <div className="row-center" style={{ color: 'var(--primary)', fontSize: '0.8rem', fontWeight: 700 }}>
          <User size={15} />
          <span>{strings.coordinator_heading}</span>
        </div>
        <div style={{ fontWeight: 700, marginTop: 2 }}>
          {venue?.coordinatorName || event.coordinatorName || strings.unavailable}
        </div>
      </div>

      {/* Save to Schedule & Export ICS */}
      <div className="grid-2">
        <button
          type="button"
          className={`btn ${isSaved ? 'btn-secondary' : 'btn-primary'} btn-full`}
          onClick={() => toggleSavedEvent(event, venueName)}
        >
          {isSaved ? <BellRing size={17} /> : <BookmarkCheck size={17} />}
          {isSaved ? strings.saved_in_schedule : strings.save_to_schedule}
        </button>
        <button
          type="button"
          className="btn btn-outline btn-full"
          onClick={() => downloadEventIcs(event, venueName)}
        >
          <CalendarPlus size={17} />
          Add Calendar Reminder (.ics)
        </button>
      </div>
    </div>
  );
};
