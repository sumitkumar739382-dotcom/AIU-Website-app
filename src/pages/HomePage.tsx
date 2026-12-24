import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookmarkCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Gavel,
  IdCard,
  Images,
  Info,
  Landmark,
  Mail,
  Megaphone,
  MessageSquareQuote,
  PackageSearch,
  Phone,
  Settings,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { useFest } from '../context/FestContext';
import { formatDay } from '../i18n/strings';
import { officialContent } from '../lib/officialContent';
import { RoleGuard } from '../types/fest';
import { getHighlightImage, SectionHeader, StateContainer } from '../components/CommonUI';
import { resolveGalleryImage } from './GalleryPage';
import { getDriveThumbnailUrl } from '../lib/googleDriveGallery';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    prefs,
    strings,
    appConfig,
    contingentsState,
    highlightsState,
    galleryState,
    emergencyContactsState,
    unreadNoticesCount,
    staffSession,
  } = useFest();

  const selectedGallery = galleryState.data
    .filter((g) => g.featured)
    .sort((a, b) => a.order - b.order);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);

  useEffect(() => {
    if (selectedGallery.length <= 1 || carouselPaused) return;
    const timer = window.setInterval(() => {
      setCarouselIdx((prev) => (prev + 1) % selectedGallery.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [selectedGallery.length, carouselPaused]);

  const activeSlide = selectedGallery.length > 0 ? selectedGallery[carouselIdx % selectedGallery.length] : null;

  const myContingent = contingentsState.data.find((c) => c.id === prefs.myContingentId);
  const isStaffAdmin =
    staffSession.kind === 'authenticated' && RoleGuard.canAccessAdmin(staffSession.role, staffSession.staff.disabled);

  const fest = officialContent.festival;
  const pillText = '06-10 January 2027';

  const tiles: Array<{
    title: string;
    sub: string;
    icon: LucideIcon;
    to: string;
    badge?: number;
    emergency?: boolean;
    onClick?: () => void;
  }> = [
    { title: strings.tile_events, sub: strings.tile_events_sub, icon: Calendar, to: '/events' },
    { title: strings.tile_venues, sub: strings.tile_venues_sub, icon: Compass, to: '/venues' },
    { title: 'Accommodation', sub: 'Hostels & Google Maps directions', icon: Landmark, to: '/accommodation' },
    { title: strings.tile_gallery, sub: strings.tile_gallery_sub, icon: Images, to: '/gallery' },
    { title: 'Lost & Found', sub: 'Report or find lost items with photos', icon: PackageSearch, to: '/lost-and-found' },
    { title: strings.tile_committee, sub: strings.tile_committee_sub, icon: IdCard, to: '/committee' },
    { title: strings.tile_rules_info, sub: strings.tile_rules_info_sub, icon: Gavel, to: '/rules-info' },
    { title: strings.tile_about, sub: strings.tile_about_sub, icon: Info, to: '/about' },
    { title: 'Messages', sub: 'Official messages from AIU & BHU dignitaries', icon: MessageSquareQuote, to: '/messages' },
    {
      title: strings.tile_notices,
      sub: strings.tile_notices_sub,
      icon: Megaphone,
      to: '/notices',
      badge: unreadNoticesCount,
    },
    { title: strings.tile_emergency, sub: strings.tile_emergency_sub, icon: ShieldAlert, to: '/help', emergency: true },
    { title: strings.tile_schedule, sub: strings.tile_schedule_sub, icon: BookmarkCheck, to: '/settings' },
    { title: strings.tile_settings, sub: strings.tile_settings_sub, icon: Settings, to: '/settings' },
    ...(isStaffAdmin
      ? [{ title: strings.tile_admin, sub: strings.tile_admin_sub, icon: ShieldCheck, to: '/admin' }]
      : []),
  ];

  const reg = officialContent.registration;

  return (
    <div className="stack-md">
      {appConfig.maintenanceMode && (
        <div className="fest-card fest-card-alert fest-card-pad row-center">
          <AlertTriangle size={20} style={{ color: 'var(--alert-crimson)', flexShrink: 0 }} />
          <span style={{ fontWeight: 600 }}>
            {appConfig.bannerMessage || strings.maintenance_active_banner}
          </span>
        </div>
      )}

      {/* Hero Banner */}
      <section className="hero-text">
        <span className="pill pill-saffron-solid">{pillText}</span>
        <h2 className="hero-banner-title">
          {fest.brandNameHindi ? `${fest.brandName} • ${fest.brandNameHindi}` : fest.brandName || strings.welcome_title}
        </h2>
        <p className="hero-banner-sub">
          {myContingent
            ? `${myContingent.universityName} (${myContingent.state})`
            : fest.fullName
              ? `${fest.fullName} • ${fest.host}`
              : strings.welcome_desc}
        </p>
      </section>

      {/* Official Brochure Card */}
      <section className="fest-card fest-card-primary fest-card-pad stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="row-center" style={{ gap: 12 }}>
            <span className="quick-tile-icon">
              <FileText size={20} />
            </span>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{strings.official_brochure_title}</div>
              <div className="muted-text" style={{ fontSize: '0.84rem' }}>
                {strings.official_brochure_sub}
              </div>
            </div>
          </div>
          <div className="row-center" style={{ gap: 8, flexWrap: 'wrap' }}>
            <a
              href="/brochure/Kashi_Yuva_Mahotsav_2027_Brochure.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              <ExternalLink size={16} />
              {strings.view_brochure}
            </a>
            <a
              href="/brochure/Kashi_Yuva_Mahotsav_2027_Brochure.pdf"
              download="Kashi_Yuva_Mahotsav_2027_Brochure.pdf"
              className="btn btn-secondary"
            >
              <Download size={16} />
              {strings.download_brochure}
            </a>
          </div>
        </div>
      </section>

      {/* Gallery Auto-Scroll Carousel (Selected Images) */}
      {activeSlide && (
        <section className="stack-sm">
          <div className="row-between">
            <SectionHeader title={strings.gallery_carousel_title} icon={<Images size={18} />} />
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '0.84rem', fontWeight: 700, padding: '4px 8px' }}
              onClick={() => navigate('/gallery')}
            >
              {strings.view_all_gallery}
            </button>
          </div>
          <div
            className="fest-card gallery-carousel"
            onMouseEnter={() => setCarouselPaused(true)}
            onMouseLeave={() => setCarouselPaused(false)}
          >
            <div className="gallery-slide" onClick={() => navigate('/gallery')}>
              <img
                src={getDriveThumbnailUrl(resolveGalleryImage(activeSlide.imageKey), 1000)}
                alt={activeSlide.title}
                onLoad={(e) => e.currentTarget.classList.add('loaded')}
              />
              <div className="gallery-slide-scrim">
                <span className="pill pill-saffron-solid">
                  {formatDay(prefs.languageCode, activeSlide.day)}
                </span>
                <div className="gallery-slide-title">{activeSlide.title}</div>
                {activeSlide.caption ? (
                  <div className="gallery-slide-caption">{activeSlide.caption}</div>
                ) : null}
              </div>
            </div>
            {selectedGallery.length > 1 && (
              <>
                <button
                  type="button"
                  className="gallery-nav-btn prev"
                  aria-label="Previous photo"
                  onClick={() =>
                    setCarouselIdx((prev) => (prev - 1 + selectedGallery.length) % selectedGallery.length)
                  }
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="gallery-nav-btn next"
                  aria-label="Next photo"
                  onClick={() => setCarouselIdx((prev) => (prev + 1) % selectedGallery.length)}
                >
                  <ChevronRight size={18} />
                </button>
                <div className="gallery-dots">
                  {selectedGallery.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`gallery-dot ${i === carouselIdx % selectedGallery.length ? 'active' : ''}`}
                      aria-label={`Slide ${i + 1}`}
                      onClick={() => setCarouselIdx(i)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Quick Access Grid */}
      <section className="stack-sm">
        <SectionHeader title={strings.quick_access} />
        <div className="quick-grid">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.title}
                type="button"
                className={`fest-card fest-card-clickable quick-tile ${tile.emergency ? 'emergency' : ''}`}
                onClick={() => (tile.onClick ? tile.onClick() : navigate(tile.to))}
              >
                <div className="quick-tile-top">
                  <span className="quick-tile-icon">
                    <Icon size={20} />
                  </span>
                  {tile.badge && tile.badge > 0 ? (
                    <span className="pill pill-alert">{tile.badge}</span>
                  ) : null}
                </div>
                <div>
                  <p className="quick-tile-title">{tile.title}</p>
                  <p className="quick-tile-sub">{tile.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Registration Summary */}
      {false && reg.provisionalDeadline && (
        <div
          className="fest-card fest-card-clickable fest-card-secondary fest-card-pad stack-sm"
          onClick={() => navigate('/registration')}
        >
          <SectionHeader title={strings.registration_title} icon={<Landmark size={18} />} />
          <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>
            Provisional entry by {reg.provisionalDeadline} • Detailed entry by {reg.detailedEntryDeadline}
          </div>
          <div className="muted-text" style={{ fontSize: '0.84rem' }}>
            Fee: Rs {reg.feePerIndividualINR}/person ({reg.feeAppliesTo}) • Caution deposit: Rs {reg.cautionDepositINR}
          </div>
        </div>
      )}

      {/* Featured Highlights */}
      <section className="stack-sm">
        <SectionHeader title={strings.featured_highlights} />
        <StateContainer state={highlightsState} emptyMessage={strings.highlights_empty_placeholder}>
          {(highlights) => (
            <div className="highlights-row">
              {highlights.map((h) => (
                <div
                  key={h.id}
                  className="fest-card fest-card-clickable highlight-card"
                  onClick={() => navigate(`/events/${h.eventId}`)}
                >
                  <img src={getHighlightImage(h.order)} alt={h.title} />
                  <div className="fest-card-pad">
                    <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>{h.title}</div>
                    <div className="muted-text" style={{ fontSize: '0.84rem' }}>{h.subtitle}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </StateContainer>
      </section>

      {/* Official Festival Contacts */}
      <section className="fest-card fest-card-alert fest-card-pad stack-sm">
        <div className="row-center">
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              background: 'var(--alert-crimson)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldAlert size={19} />
          </span>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>{strings.emergency_banner_title}</h3>
        </div>

        {officialContent.contacts.length > 0 ? (
          <div className="stack-sm">
            {officialContent.contacts.map((c) => (
              <div key={c.name} className="fest-card fest-card-pad row-between">
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{c.name}</div>
                  <div className="muted-text" style={{ fontSize: '0.82rem' }}>{c.role}</div>
                  {c.phone ? (
                    <div style={{ color: 'var(--alert-crimson)', fontWeight: 600, fontSize: '0.85rem' }}>{c.phone}</div>
                  ) : c.email ? (
                    <div style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.85rem' }}>{c.email}</div>
                  ) : null}
                </div>
                {c.phone ? (
                  <a href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`} className="btn btn-danger">
                    <Phone size={15} />
                    {strings.call_now}
                  </a>
                ) : c.email ? (
                  <a href={`mailto:${c.email}?subject=${encodeURIComponent(fest.brandName)}`} className="btn btn-outline">
                    <Mail size={15} />
                    {strings.email_now}
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="chip-row">
            {emergencyContactsState.data.slice(0, 3).map((ec) => (
              <a key={ec.id} href={`tel:${ec.phone.replace(/[^0-9+]/g, '')}`} className="btn btn-danger">
                <Phone size={15} />
                {ec.label.split('(')[0].trim()}
              </a>
            ))}
          </div>
        )}
      </section>

      {/* BHU Emergency Contact Numbers */}
      <section className="fest-card fest-card-alert fest-card-pad stack-sm">
        <SectionHeader
          title="BHU Emergency Contact Numbers"
          icon={<ShieldAlert size={18} style={{ color: 'var(--alert-crimson)' }} />}
        />
        <div className="stack-sm">
          {[
            {
              title: '1. Chief Proctor Office, BHU',
              phones: ['0542 2369 134', '0542 2369 242', '+91 88872 55334'],
            },
            {
              title: '2. B.H.U. Control Room',
              phones: ['0542 2369 242'],
            },
            {
              title: '3. S.S.H. Emergency Ward',
              phones: ['0542 2309 308', '0542 2309 309'],
            },
            {
              title: '4. Ambulance BHU',
              phones: ['0542 2369 088', '0542 2369 033'],
            },
          ].map((group) => (
            <div key={group.title} className="fest-card fest-card-pad stack-xs">
              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{group.title}</div>
              <div className="chip-row">
                {group.phones.map((num) => (
                  <a
                    key={`${group.title}-${num}`}
                    href={`tel:${num.replace(/[^0-9+]/g, '')}`}
                    className="btn btn-danger"
                    style={{ fontSize: '0.84rem', padding: '6px 12px' }}
                  >
                    <Phone size={14} />
                    {num}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
