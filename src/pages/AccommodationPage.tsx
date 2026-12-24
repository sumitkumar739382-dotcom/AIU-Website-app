import React from 'react';
import { Building2, Image as ImageIcon, Navigation } from 'lucide-react';
import { PageTopBar, SectionHeader } from '../components/CommonUI';
import { safeHttpsUrl } from '../lib/urlSafety';

interface HostelItem {
  id: string;
  name: string;
  imageUrl?: string;
  mapsUrl: string;
}

const HOSTELS: HostelItem[] = [
  {
    id: 'birla_a',
    name: 'Birla A Hostel',
    imageUrl: '/images/hostels/hostel_birla.jpg',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Birla+A+Hostel+BHU+Varanasi',
  },
  {
    id: 'birla_c',
    name: 'Birla C Hostel',
    imageUrl: '/images/hostels/hostel_birla.jpg',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Birla+C+Hostel+BHU+Varanasi',
  },
  {
    id: 'svbp',
    name: 'Sardar Vallabhbhai Patel (SVBP) Hostel',
    imageUrl: '/images/hostels/hostel_svbp.webp',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=SVBP+Hostel+BHU+Varanasi',
  },
  {
    id: 'and',
    name: 'Acharya Narendra Dev (AND) Hostel',
    imageUrl: '/images/hostels/hostel_and.jpg',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=AND+Hostel+BHU+Varanasi',
  },
  {
    id: 'rrmr',
    name: 'Raja Ram Mohan Roy (RRMR) Hostel',
    imageUrl: '/images/hostels/hostel_rrmr.jpg',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Raja+Ram+Mohan+Roy+Hostel+BHU',
  },
  {
    id: 'bhabha',
    name: 'Bhabha Hostel',
    imageUrl: '/images/hostels/hostel_bhabha.jpg',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Bhabha+Hostel+BHU+Varanasi',
  },
  {
    id: 'brajnath',
    name: 'Pandit Brajnath Hostel',
    imageUrl: '/images/hostels/hostel_brajnath.webp',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Pt+Brajnath+Hostel+BHU',
  },
  {
    id: 'new_intl_boys',
    name: 'New International Boys Hostel',
    imageUrl: '/images/hostels/hostel_new_intl_boys.webp',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=New+International+Boys+Hostel+BHU',
  },
  {
    id: 'moona_devi',
    name: 'Moona Devi Hostel',
    imageUrl: '/images/hostels/hostel_moona_devi.webp',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Moona+Devi+Hostel+BHU',
  },
  {
    id: 'new_pg_girls',
    name: 'New Postgraduate Girls Hostel',
    imageUrl: '/images/hostels/hostel_new_pg_girls.jpg',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=New+PG+Girls+Hostel+BHU',
  },
  {
    id: 'nursing',
    name: 'Nursing Hostel',
    mapsUrl: 'https://maps.app.goo.gl/3aXgJNcGLgA3Gq9M8',
  },
];

export const AccommodationPage: React.FC = () => {
  return (
    <div className="stack-md">
      <PageTopBar title="Accommodation" />
      <SectionHeader
        title="BHU Hostels — Accommodation & Locations"
        icon={<Building2 size={18} />}
        trailing={String(HOSTELS.length)}
      />

      <div className="fest-card fest-card-secondary fest-card-pad stack-xs" style={{ fontSize: '0.88rem' }}>
        <div>
          The following list compiles the 11 BHU hostels identified for the festival. Select <strong>Open Google Maps</strong> to view the corresponding map location.
        </div>
        <div className="muted-text" style={{ fontSize: '0.82rem' }}>
          Note: The map links open Google Maps search results for each hostel name; they are not guaranteed to be individually verified map pins.
        </div>
      </div>

      <div className="grid-2">
        {HOSTELS.map((hostel, idx) => (
          <article key={hostel.id} className="fest-card fest-card-pad stack-sm">
            {hostel.imageUrl ? (
              <div
                style={{
                  width: '100%',
                  height: 200,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid var(--outline-variant, #e2d5c3)',
                  background: 'var(--surface-variant, #f5ede0)',
                }}
              >
                <img
                  src={hostel.imageUrl}
                  alt={hostel.name}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            ) : (
              <div className="fest-media-placeholder" aria-label={`${hostel.name} photo placeholder`}>
                <ImageIcon size={22} />
                <span>Hostel photo placeholder</span>
              </div>
            )}
            <div style={{ fontWeight: 700, fontSize: '1.04rem' }}>
              {idx + 1}. {hostel.name}
            </div>
            <div className="muted-text" style={{ fontSize: '0.85rem' }}>
              Banaras Hindu University, Varanasi
            </div>
            <a
              href={safeHttpsUrl(hostel.mapsUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              <Navigation size={16} />
              Open Google Maps
            </a>
          </article>
        ))}
      </div>
    </div>
  );
};
