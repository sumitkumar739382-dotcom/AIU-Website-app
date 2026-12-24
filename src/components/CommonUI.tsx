import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  BookmarkCheck,
  Calendar,
  Compass,
  Flag,
  HelpCircle,
  Home,
  Info,
  MapPin,
  Megaphone,
  Music,
  Palette,
  RotateCcw,
  Settings,
  Theater,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useFest, type UiCollectionState } from '../context/FestContext';
import { BHU_CAMPUS_CONSTANTS, type FestEvent, type Venue } from '../types/fest';

export function getCategoryImage(category: string): string {
  switch (category.trim().toLowerCase()) {
    case 'music':
    case 'dance':
      return '/images/img_cultural_music_dance.jpg';
    case 'theatre':
    case 'literary':
    case 'fine arts':
      return '/images/img_theatre_literary_arts.jpg';
    default:
      return '/images/img_cultural_music_dance.jpg';
  }
}

export function getHighlightImage(order: number): string {
  return order % 2 === 1 ? '/images/img_cultural_music_dance.jpg' : '/images/img_theatre_literary_arts.jpg';
}

export function CategoryIcon({ category, size = 14 }: { category: string; size?: number }) {
  switch (category.trim().toLowerCase()) {
    case 'dance':
      return <Megaphone size={size} />;
    case 'theatre':
      return <Theater size={size} />;
    case 'literary':
      return <BookOpen size={size} />;
    case 'fine arts':
      return <Palette size={size} />;
    default:
      return <Music size={size} />;
  }
}

export function CategoryBadge({ category }: { category: string }) {
  const cat = category || 'Music';
  return (
    <span className="pill pill-secondary">
      <CategoryIcon category={cat} size={13} />
      {cat}
    </span>
  );
}

export function LiveStatusBadge({ status }: { status: string }) {
  const lower = status.toLowerCase();
  let color = 'var(--secondary)';
  if (lower === 'open') color = 'var(--status-open)';
  else if (lower === 'in progress') color = 'var(--status-progress)';
  else if (lower === 'crowded') color = 'var(--status-crowded)';
  else if (lower === 'closed') color = 'var(--status-closed)';

  return (
    <span
      className="pill"
      style={{
        color,
        background: `color-mix(in srgb, ${color} 14%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 45%, transparent)`,
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: color, display: 'inline-block' }} />
      {status}
    </span>
  );
}

export function SectionHeader({
  title,
  icon,
  trailing,
}: {
  title: string;
  icon?: React.ReactNode;
  trailing?: string;
}) {
  return (
    <div className="section-header">
      <h2 className="section-header-title">
        {icon && <span style={{ color: 'var(--primary)', display: 'inline-flex' }}>{icon}</span>}
        <span>{title}</span>
      </h2>
      {trailing && <span className="pill pill-primary">{trailing}</span>}
    </div>
  );
}

export function StateContainer<T>({
  state,
  emptyMessage,
  children,
}: {
  state: UiCollectionState<T>;
  emptyMessage: string;
  children: (data: T[]) => React.ReactNode;
}) {
  const { strings } = useFest();

  if (state.status === 'loading') {
    return (
      <div className="fest-card fest-card-pad" style={{ textAlign: 'center', padding: 28 }}>
        <p className="muted-text" style={{ margin: 0 }}>{strings.loading_data}</p>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="fest-card fest-card-alert fest-card-pad" style={{ textAlign: 'center', padding: 24 }}>
        <h3 style={{ margin: '0 0 6px' }}>{strings.error_state_title}</h3>
        <p className="muted-text" style={{ margin: 0 }}>{state.error || strings.error_boundary_desc}</p>
      </div>
    );
  }

  if (state.data.length === 0) {
    return (
      <div className="fest-card fest-card-muted fest-card-pad" style={{ textAlign: 'center', padding: 28 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: 'var(--primary-container)',
            color: 'var(--on-primary-container)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 8,
          }}
        >
          <Info size={22} />
        </div>
        <h3 style={{ margin: '0 0 4px' }}>{strings.empty_state_title}</h3>
        <p className="muted-text" style={{ margin: 0 }}>{emptyMessage}</p>
      </div>
    );
  }

  return <>{children(state.data)}</>;
}

export function formatBrochureTiming(ev: FestEvent): string {
  const minM = ev.minMinutes;
  const maxM = ev.maxMinutes;
  let base = 'Schedule: To be announced';
  if (minM != null && maxM != null && minM === maxM) base = `${maxM} mins`;
  else if (minM != null && maxM != null) base = `${minM}–${maxM} mins`;
  else if (maxM != null) base = `Up to ${maxM} mins`;
  else if (minM != null) base = `Min ${minM} mins`;
  return ev.setupMinutes && ev.setupMinutes > 0 ? `${base} (+${ev.setupMinutes} min setup)` : base;
}

export function formatFirestoreDate(val: unknown, fallback = 'Just now'): string {
  if (!val) return fallback;
  let d: Date | null = null;
  if (val instanceof Date) d = val;
  else if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    d = (val as { toDate: () => Date }).toDate();
  } else if (typeof val === 'object' && val !== null && 'seconds' in val) {
    d = new Date(Number((val as { seconds: number }).seconds) * 1000);
  }
  if (!d || Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function downloadEventIcs(ev: FestEvent, venueName: string) {
  const dayOffset = Math.max(0, (ev.day || 1) - 1);
  const startDate = new Date(Date.UTC(2027, 0, 6 + dayOffset, 4, 30, 0));
  const match = ev.startTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (match) {
    let h = Number.parseInt(match[1], 10);
    const m = Number.parseInt(match[2], 10);
    const ap = (match[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    // Convert IST (+05:30) to UTC
    const istMinutes = h * 60 + m - 330;
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCMinutes(istMinutes);
  }
  const endDate = new Date(startDate.getTime() + Math.max(30, ev.durationMin || 60) * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kashi Yuva Mahotsav//BHU Varanasi//EN',
    'BEGIN:VEVENT',
    `UID:${ev.id}@aiuyouthfest.bhuvns`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(startDate)}`,
    `DTEND:${fmt(endDate)}`,
    `SUMMARY:${ev.title} — Kashi Yuva Mahotsav`,
    `LOCATION:${venueName || 'Banaras Hindu University, Varanasi'}`,
    `DESCRIPTION:${(ev.description || ev.title).replace(/\n/g, '\\n')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${ev.title} starts in 30 minutes`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function BhuCampusMap({
  focusedVenue,
  allVenues = [],
  onSelectVenue,
  onMapTap,
  showVenueChips = false,
}: {
  focusedVenue: Venue | null;
  allVenues?: Venue[];
  onSelectVenue?: (venue: Venue) => void;
  onMapTap?: (normX: number, normY: number) => void;
  showVenueChips?: boolean;
}) {
  const { strings } = useFest();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const clampOffset = (nx: number, ny: number, nextScale: number) => {
    const el = viewportRef.current;
    if (!el || nextScale <= 1.01) return { x: 0, y: 0 };
    const maxX = (el.clientWidth * (nextScale - 1)) / 2;
    const maxY = (el.clientHeight * (nextScale - 1)) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  };

  const adjustScale = (delta: number) => {
    const next = Math.max(1, Math.min(4, Number((scale + delta).toFixed(2))));
    setScale(next);
    setOffset((prev) => clampOffset(prev.x, prev.y, next));
  };

  const handleReset = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    if (scale > 1) {
      setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, scale));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTap = !dragRef.current.moved;
    dragRef.current.active = false;
    if (wasTap && onMapTap && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const tapX = e.clientX - rect.left;
      const tapY = e.clientY - rect.top;
      const w = rect.width || 1;
      const h = rect.height || 1;
      const px = (tapX - offset.x - w / 2) / scale + w / 2;
      const py = (tapY - offset.y - h / 2) / scale + h / 2;
      onMapTap(Math.max(0, Math.min(1, px / w)), Math.max(0, Math.min(1, py / h)));
    }
  };

  const pinnedVenues = allVenues.filter((v) => v.hasCoordinates !== false);

  return (
    <div className="campus-map-frame">
      <div
        ref={viewportRef}
        className="campus-map-viewport"
        style={{ cursor: onMapTap ? 'crosshair' : scale > 1 ? 'grab' : 'default' }}
        onWheel={(e) => {
          e.preventDefault();
          adjustScale(e.deltaY < 0 ? 0.35 : -0.35);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
      >
        <div
          className="campus-map-canvas"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          }}
        >
          <img src="/images/img_bhu_campus_map.jpg" alt={strings.campus_map_title} draggable={false} />

          {/* BHU Lanka Gate Landmark */}
          <div
            className="map-pin-gate"
            style={{
              left: `${BHU_CAMPUS_CONSTANTS.SINGH_DWAR_MAP_X * 100}%`,
              top: `${BHU_CAMPUS_CONSTANTS.SINGH_DWAR_MAP_Y * 100}%`,
              transform: `translate(-50%, -100%) scale(${1 / scale})`,
            }}
          >
            <span className="map-pin-gate-dot">
              <Flag size={12} />
            </span>
            <span className="map-pin-gate-label">{strings.singh_dwar_gate}</span>
          </div>

          {/* Other venue pins */}
          {pinnedVenues
            .filter((v) => v.id !== focusedVenue?.id)
            .map((v) => (
              <button
                key={v.id}
                type="button"
                title={v.name}
                className="map-pin-other"
                style={{
                  left: `${Math.max(0.04, Math.min(0.96, v.mapX)) * 100}%`,
                  top: `${Math.max(0.04, Math.min(0.96, v.mapY)) * 100}%`,
                  transform: `translate(-50%, -50%) scale(${1 / scale})`,
                }}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onSelectVenue?.(v);
                }}
              >
                <MapPin size={14} />
              </button>
            ))}

          {/* Focused Venue Red Pin */}
          {focusedVenue && focusedVenue.hasCoordinates !== false && (
            <div
              className="map-pin-active"
              style={{
                left: `${Math.max(0.03, Math.min(0.97, focusedVenue.mapX)) * 100}%`,
                top: `${Math.max(0.03, Math.min(0.97, focusedVenue.mapY)) * 100}%`,
                transform: `translate(-50%, -85%) scale(${1 / scale})`,
              }}
            >
              <span className="map-pin-pulse" />
              <MapPin size={30} color="#d32f2f" fill="#d32f2f" />
            </div>
          )}
        </div>
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <span className="muted-text" style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ZoomIn size={14} />
          {strings.pinch_zoom_hint}
        </span>
        <div className="row-center">
          <button type="button" className="btn btn-outline" style={{ minHeight: 34, padding: '4px 10px' }} onClick={() => adjustScale(-0.5)}>
            <ZoomOut size={14} />
          </button>
          <button type="button" className="btn btn-outline" style={{ minHeight: 34, padding: '4px 10px' }} onClick={() => adjustScale(0.5)}>
            <ZoomIn size={14} />
          </button>
          {scale > 1 && (
            <button type="button" className="btn btn-ghost" style={{ minHeight: 34, padding: '4px 10px' }} onClick={handleReset}>
              <RotateCcw size={14} />
              {strings.reset_zoom}
            </button>
          )}
        </div>
      </div>

      {showVenueChips && pinnedVenues.length > 0 && (
        <div className="chip-row">
          {pinnedVenues.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`chip ${v.id === focusedVenue?.id ? 'active' : ''}`}
              onClick={() => onSelectVenue?.(v)}
            >
              <MapPin size={13} />
              {v.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PageTopBar({ title, backTo }: { title: string; backTo?: string }) {
  const navigate = useNavigate();
  const { strings } = useFest();
  return (
    <header className="top-app-bar">
      <div className="top-bar-left">
        <button
          type="button"
          className="icon-btn"
          aria-label={strings.back_cd}
          onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="top-bar-title">{title}</h1>
      </div>
    </header>
  );
}

export function MainLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { prefs, strings, unreadNoticesCount, toastMessage } = useFest();
  const [showCopyright, setShowCopyright] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const [dockHeight, setDockHeight] = useState<number | null>(null);
  const lastScrollY = useRef(0);
  const ticking = useRef(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const mainTabs = [
    { path: '/', label: strings.nav_home, icon: Home },
    { path: '/events', label: strings.nav_events, icon: Calendar },
    { path: '/venues', label: strings.nav_venues, icon: Compass },
    { path: '/notices', label: strings.nav_notices, icon: Megaphone, badge: unreadNoticesCount },
    { path: '/help', label: strings.nav_help, icon: HelpCircle },
  ];

  const isMainTab = mainTabs.some((t) => t.path === location.pathname);
  const activeTab = mainTabs.find((t) => t.path === location.pathname);

  useEffect(() => {
    setNavHidden(false);
    lastScrollY.current = window.scrollY || 0;
  }, [location.pathname]);

  useEffect(() => {
    if (!isMainTab) {
      setNavHidden(false);
      return;
    }
    const update = () => {
      ticking.current = false;
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (y <= 10 || (maxScroll > 0 && y >= maxScroll - 24)) {
        setNavHidden(false);
        lastScrollY.current = y;
        return;
      }
      const delta = y - lastScrollY.current;
      if (delta > 10) {
        setNavHidden(true);
        lastScrollY.current = y;
      } else if (delta < -10) {
        setNavHidden(false);
        lastScrollY.current = y;
      }
    };
    const onScroll = () => {
      if (!ticking.current) {
        ticking.current = true;
        window.requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isMainTab]);

  useEffect(() => {
    const el = dockRef.current;
    if (!isMainTab || !el) {
      setDockHeight(null);
      return;
    }
    const measure = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setDockHeight(h);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isMainTab]);

  const dockStyle =
    isMainTab && dockHeight !== null
      ? ({ '--dock-height': `${dockHeight}px` } as React.CSSProperties)
      : undefined;

  return (
    <div className="app-shell" style={dockStyle}>
      <div className="status-bar-scrim" aria-hidden="true" />
      {isMainTab && (
        <aside className="nav-rail" aria-label="Primary navigation">
          <img
            src="/images/launcher_emblem_transparent.png"
            alt={strings.app_name}
            className="nav-rail-brand"
            onClick={() => navigate('/')}
          />
          {mainTabs.map((tab) => {
            const Icon = tab.icon;
            const active = location.pathname === tab.path;
            return (
              <button
                key={tab.path}
                type="button"
                className={`nav-rail-item ${active ? 'active' : ''}`}
                onClick={() => navigate(tab.path)}
              >
                <span className="nav-icon-pill">
                  <Icon size={20} />
                  {tab.badge && tab.badge > 0 ? <span className="badge-dot">{tab.badge}</span> : null}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>
      )}

      <div className="main-column">
        <div className="official-page-header">
          {location.pathname === '/' ? (
            <picture className="official-header-picture">
              <source media="(min-width: 768px)" srcSet="/assets/aistudio/desktop_f9cb57b1.jpg" />
              <img
                src="/assets/aistudio/mobile_d495e1e4.jpg"
                alt="Banaras Hindu University & AIU Kashi Yuva Mahotsav 2027"
                className="official-header-home"
              />
            </picture>
          ) : (
            <img
              src="/images/official_header.png"
              width={1024}
              height={197}
              alt="Banaras Hindu University & AIU Kashi Yuva Mahotsav 2027"
              className="official-header-img"
            />
          )}
        </div>

        {false && isMainTab && (
          <header className="top-app-bar">
            <div className="top-bar-left">
              <img src="/images/launcher_emblem.jpg" alt={strings.app_name} className="top-bar-emblem" />
              <h1 className="top-bar-title font-display">
                {location.pathname === '/' ? strings.app_name : activeTab?.label || strings.app_name}
              </h1>
            </div>
            <div className="top-bar-actions">
              <button
                type="button"
                className="icon-btn"
                title={strings.my_schedule_title}
                onClick={() => navigate('/settings')}
              >
                <BookmarkCheck size={20} />
                {prefs.savedEventIds.length > 0 && (
                  <span className="badge-dot">{prefs.savedEventIds.length}</span>
                )}
              </button>
              <button
                type="button"
                className="icon-btn"
                title={strings.tile_settings}
                onClick={() => navigate('/settings')}
              >
                <Settings size={20} />
              </button>
            </div>
          </header>
        )}

        <main className="content-container">{children}</main>

        <footer className="desktop-skyline-footer" aria-label="Festival skyline footer">
          <img
            src="/images/official_footer.png"
            alt="Kashi Yuva Mahotsav 2027 — Varanasi Skyline"
            className="desktop-skyline-img"
          />
          <div className="desktop-skyline-rule" />
          <p className="desktop-skyline-credit">
            {strings.app_name} • Banaras Hindu University • Association of Indian Universities
          </p>
        </footer>
        <div className="footer-copyright-bar desktop-only-footer">
          <button
            type="button"
            className="copyright-footer-btn"
            onClick={() => setShowCopyright(true)}
          >
            © Dean of Students, BHU
          </button>
        </div>
      </div>

      {isMainTab && (
        <div ref={dockRef} className={`site-dock-wrapper ${navHidden ? 'hidden' : ''}`}>
          <div className="footer-copyright-bar mobile-dock-footer">
            <button
              type="button"
              className="copyright-footer-btn"
              onClick={() => setShowCopyright(true)}
            >
              © Dean of Students, BHU
            </button>
          </div>
          <nav className="site-dock" aria-label="Mobile navigation">
            {mainTabs.map((tab) => {
              const Icon = tab.icon;
              const active = location.pathname === tab.path;
              return (
                <button
                  key={tab.path}
                  type="button"
                  className={`site-dock-btn ${active ? 'active' : ''}`}
                  onClick={() => navigate(tab.path)}
                >
                  <span className="nav-icon-pill">
                    <Icon size={20} />
                    {tab.badge && tab.badge > 0 ? <span className="badge-dot">{tab.badge}</span> : null}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {showCopyright && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setShowCopyright(false)}>
          <div className="fest-card fest-card-pad modal-card stack-sm" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>© Dean of Students, BHU</h3>
            <p className="muted-text" style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
              © 2026–2027 Office of the Dean of Students, Banaras Hindu University (BHU), Varanasi.
              <br />
              Official portal for Kashi Yuva Mahotsav 2027 — AIU&apos;s 40th Inter-University North Central Zone Youth Festival.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setShowCopyright(false)}>
              Close
            </button>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="snackbar-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
