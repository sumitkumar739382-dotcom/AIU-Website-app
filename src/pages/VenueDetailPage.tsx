import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Compass, Image, Navigation, User } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { formatCapacity } from '../i18n/strings';
import { getVenuePhotoUrl, officialContent } from '../lib/officialContent';
import { safeHttpsUrl } from '../lib/urlSafety';
import { LiveStatusBadge, PageTopBar, SectionHeader } from '../components/CommonUI';

export const VenueDetailPage: React.FC = () => {
  const { venueId = '' } = useParams();
  const navigate = useNavigate();
  const { prefs, strings, venuesState } = useFest();

  const allVenues = venuesState.data;
  const venue = allVenues.find((v) => v.id === venueId);

  if (venuesState.status === 'loading' && !venue) {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.nav_venues} />
        <div className="fest-card fest-card-pad" style={{ textAlign: 'center', padding: 32 }}>
          <p className="muted-text">{strings.loading_data}</p>
        </div>
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="stack-md">
        <PageTopBar title={strings.nav_venues} />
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

  const howToReach = venue.howToReach || venue.directions?.[0]?.steps?.join(' • ') || '';
  const photoUrl = getVenuePhotoUrl(venue.id);

  return (
    <div className="stack-md">
      <PageTopBar title={venue.name || strings.nav_venues} />

      <div className="stack-sm">
        <div className="row-between">
          {venue.liveStatus ? (
            <LiveStatusBadge status={venue.liveStatus} />
          ) : venue.qrOnBrochure ? (
            <span className="pill pill-secondary">{strings.brochure_qr_badge}</span>
          ) : (
            <span />
          )}
          <span className="pill pill-primary">
            {venue.capacity > 0
              ? formatCapacity(prefs.languageCode, venue.capacity)
              : `Capacity: ${strings.to_be_announced}`}
          </span>
        </div>

        <h1 className="font-display" style={{ margin: 0, fontSize: '1.6rem' }}>{venue.name}</h1>
        {photoUrl ? (
          <div
            style={{
              width: '100%',
              height: 220,
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid var(--outline-variant, #e2d5c3)',
              background: 'var(--surface-variant, #f5ede0)',
            }}
          >
            <img
              src={photoUrl}
              alt={venue.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
        ) : (
          <div className="fest-media-placeholder" aria-label={`${venue.name} photo placeholder`}>
            <Image size={24} />
            <span>Venue photo placeholder</span>
          </div>
        )}
        <p style={{ margin: 0, lineHeight: 1.55 }}>
          {venue.description || `Venue details: ${strings.to_be_announced}`}
        </p>
        <div className="fest-card fest-card-pad row-center" style={{ fontSize: '0.94rem' }}>
          <User size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>
              {strings.coordinator_heading}
            </div>
            <div style={{ fontWeight: 700 }}>{venue.coordinatorName || strings.unavailable}</div>
          </div>
        </div>
      </div>

      {venue.facilities.length > 0 && (
        <section className="stack-sm">
          <SectionHeader title={strings.facilities_heading} />
          <div className="chip-row">
            {venue.facilities.map((f) => (
              <span key={f} className="pill pill-neutral">
                {f}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="fest-card fest-card-pad stack-sm">
        <SectionHeader title={strings.campus_map_title} icon={<Compass size={18} />} />
        <div className="fest-card" style={{ overflow: 'hidden' }}>
          <iframe
            title={venue.name}
            src={`https://maps.google.com/maps?q=${encodeURIComponent(`${venue.name}, Banaras Hindu University, Varanasi`)}&z=16&output=embed`}
            style={{ width: '100%', height: 300, border: 0, display: 'block' }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        {howToReach && (
          <div className="muted-text" style={{ fontSize: '0.9rem' }}>
            {strings.how_to_reach_heading}: {howToReach}
          </div>
        )}
        {venue.mapsUrl ? (
          <a
            href={safeHttpsUrl(venue.mapsUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-full"
          >
            <Navigation size={16} />
            {strings.get_directions_google_maps}
          </a>
        ) : (
          <p className="muted-text" style={{ margin: 0 }}>
            {strings.get_directions_google_maps}: {strings.unavailable}
          </p>
        )}
      </section>

      {venue.directions.length > 0 ? (
        <section className="stack-sm">
          <SectionHeader title={strings.directions_heading} icon={<Navigation size={18} />} />
          {venue.directions.map((dir) => (
            <div key={dir.from} className="fest-card fest-card-pad stack-sm">
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                {prefs.languageCode === 'hi' ? `${dir.from} से` : `From ${dir.from}`}
              </div>
              <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
                {dir.steps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      ) : officialContent.howToReach.options.length > 0 ? (
        <section className="fest-card fest-card-pad stack-sm">
          <SectionHeader title={strings.travel_routes_heading} icon={<Navigation size={18} />} />
          {officialContent.howToReach.mainEntry && (
            <div style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.9rem' }}>
              Main Entry: {officialContent.howToReach.mainEntry}
            </div>
          )}
          {officialContent.howToReach.options.map((opt) => (
            <div key={opt.from} className="muted-text" style={{ fontSize: '0.88rem' }}>
              <strong>{opt.from}</strong> ({opt.distanceKm} km): {opt.via.join(' → ')}
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
};
