import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Clock, MapPin, Search } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { formatDay, formatDuration } from '../i18n/strings';
import { CategoryBadge, formatBrochureTiming, StateContainer } from '../components/CommonUI';

const CATEGORIES = ['All', 'Music', 'Dance', 'Theatre', 'Literary', 'Fine Arts'];
const DAY_DATES: Record<number, string> = {
  1: '06-01-2027',
  2: '07-01-2027',
  3: '08-01-2027',
  4: '09-01-2027',
  5: '10-01-2027',
};

export const EventsPage: React.FC = () => {
  const navigate = useNavigate();
  const { prefs, strings, eventsState, venuesState, toggleSavedEvent } = useFest();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDay, setSelectedDay] = useState(0);

  const venueMap = useMemo(
    () => new Map(venuesState.data.map((v) => [v.id, v])),
    [venuesState.data],
  );

  const hasAssignedDays = useMemo(
    () => eventsState.data.some((ev) => ev.day > 0),
    [eventsState.data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eventsState.data.filter((ev) => {
      const catOk = selectedCategory === 'All' || ev.category.toLowerCase() === selectedCategory.toLowerCase();
      const dayOk = !hasAssignedDays || selectedDay === 0 || ev.day === selectedDay;
      const venueName = (venueMap.get(ev.venueId)?.name || '').toLowerCase();
      const searchOk =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        (ev.hindiName || '').toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.rules.toLowerCase().includes(q) ||
        ev.judgingCriteria.toLowerCase().includes(q) ||
        venueName.includes(q);
      return catOk && dayOk && searchOk;
    });
  }, [eventsState.data, search, selectedCategory, selectedDay, hasAssignedDays, venueMap]);

  return (
    <div className="stack-md">
      <div className="search-box">
        <Search size={18} className="search-box-icon" />
        <input
          type="search"
          className="input-field"
          placeholder={strings.search_events}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="chip-row">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`chip ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat === 'All' ? strings.all_categories : cat}
          </button>
        ))}
      </div>

      <StateContainer state={eventsState} emptyMessage={strings.schedule_publish_soon}>
        {() => (
          <>
            {hasAssignedDays ? (
              <div className="chip-row">
                <button
                  type="button"
                  className={`chip ${selectedDay === 0 ? 'active' : ''}`}
                  onClick={() => setSelectedDay(0)}
                >
                  {strings.all_days}
                </button>
                {[1, 2, 3, 4, 5].map((day) => (
                  <button
                    key={day}
                    type="button"
                    className={`chip ${selectedDay === day ? 'active' : ''}`}
                    onClick={() => setSelectedDay(day)}
                  >
                    {formatDay(prefs.languageCode, day)} • {DAY_DATES[day]}
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted-text" style={{ margin: 0, fontSize: '0.84rem' }}>
                {strings.schedule_publish_soon}
              </p>
            )}

            {filtered.length === 0 ? (
              <div className="fest-card fest-card-muted fest-card-pad" style={{ textAlign: 'center', padding: 28 }}>
                <p className="muted-text" style={{ margin: 0 }}>{strings.empty_results}</p>
              </div>
            ) : (
              <div className="stack-sm">
                {filtered.map((ev) => {
                  const venueName = venueMap.get(ev.venueId)?.name || ev.venueId || strings.to_be_announced;
                  const isSaved = prefs.savedEventIds.includes(ev.id);
                  const timingText =
                    ev.day > 0
                      ? `${ev.startTime || strings.to_be_announced} • ${
                          ev.durationMin > 0
                            ? formatDuration(prefs.languageCode, ev.durationMin)
                            : formatBrochureTiming(ev)
                        }`
                      : formatBrochureTiming(ev);

                  return (
                    <article
                      key={ev.id}
                      className="fest-card fest-card-clickable fest-card-pad stack-sm"
                      onClick={() => navigate(`/events/${ev.id}`)}
                    >
                      <div className="row-between">
                        <CategoryBadge category={ev.category} />
                        <div className="row-center">
                          <span className={`pill ${ev.day > 0 ? 'pill-primary' : 'pill-neutral'}`}>
                            {ev.day > 0 ? `${formatDay(prefs.languageCode, ev.day)} • ${DAY_DATES[ev.day] || ''}` : strings.to_be_announced}
                          </span>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={isSaved ? strings.saved_in_schedule : strings.save_to_schedule}
                            title={isSaved ? strings.saved_in_schedule : strings.save_to_schedule}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSavedEvent(ev, venueName);
                            }}
                          >
                            {isSaved ? (
                              <BookmarkCheck size={19} style={{ color: 'var(--secondary)' }} />
                            ) : (
                              <Bookmark size={19} className="muted-text" />
                            )}
                          </button>
                        </div>
                      </div>

                      <h3 className="font-display" style={{ margin: 0, fontSize: '1.15rem' }}>
                        {ev.hindiName ? `${ev.title} (${ev.hindiName})` : ev.title}
                      </h3>

                      <div className="row-center muted-text" style={{ fontSize: '0.84rem' }}>
                        <Clock size={15} style={{ color: 'var(--primary)' }} />
                        <span>{timingText}</span>
                      </div>

                      {ev.maxTotal && ev.maxTotal > 0 ? (
                        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--primary)' }}>
                          Max total: {ev.maxTotal} ({ev.maxParticipants} participants, {ev.maxAccompanists} accompanists) •{' '}
                          {ev.entriesPerUniversity} entry/univ
                        </div>
                      ) : null}

                      <div className="row-center muted-text" style={{ fontSize: '0.84rem' }}>
                        <MapPin size={15} style={{ color: 'var(--secondary)' }} />
                        <span>
                          {strings.venue_heading}: {venueName}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </StateContainer>
    </div>
  );
};
