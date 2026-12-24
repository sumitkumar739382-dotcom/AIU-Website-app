import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FestProvider } from './context/FestContext';
import { MainLayout } from './components/CommonUI';
import { HomePage } from './pages/HomePage';
import { EventsPage } from './pages/EventsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { VenuesPage } from './pages/VenuesPage';
import { VenueDetailPage } from './pages/VenueDetailPage';
import { NoticesPage } from './pages/NoticesPage';
import { NoticeDetailPage } from './pages/NoticeDetailPage';

const HelpPage = lazy(() => import('./pages/HelpPage').then((m) => ({ default: m.HelpPage })));
const GalleryPage = lazy(() => import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage })));
const LostAndFoundPage = lazy(() => import('./pages/LostAndFoundPage').then((m) => ({ default: m.LostAndFoundPage })));
const AboutFestivalPage = lazy(() => import('./pages/FestivalInfoPages').then((m) => ({ default: m.AboutFestivalPage })));
const CommitteePage = lazy(() => import('./pages/FestivalInfoPages').then((m) => ({ default: m.CommitteePage })));
const RulesInfoPage = lazy(() => import('./pages/FestivalInfoPages').then((m) => ({ default: m.RulesInfoPage })));
const AccommodationPage = lazy(() => import('./pages/AccommodationPage').then((m) => ({ default: m.AccommodationPage })));
const MessagesPage = lazy(() => import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const StaffAuthPage = lazy(() => import('./pages/StaffAuthPage').then((m) => ({ default: m.StaffAuthPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

export const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 1000);
    return () => window.clearTimeout(timer);
  }, []);

  if (showSplash) {
    return (
      <div className="splash-overlay" role="status" aria-label="Loading Kashi Yuva Mahotsav 2027">
        <picture className="splash-poster-picture">
          <source media="(min-width: 768px)" srcSet="/assets/aistudio/desktop_f9cb57b1.jpg" />
          <img
            src="/assets/aistudio/mobile_d495e1e4.jpg"
            alt="AIU 40th Inter-University North Central Zone Youth Festival 2026-27"
            className="splash-poster-img"
          />
        </picture>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <FestProvider>
        <MainLayout>
          <Suspense fallback={<div className="fest-card fest-card-pad empty-state">Loading…</div>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:eventId" element={<EventDetailPage />} />
              <Route path="/venues" element={<VenuesPage />} />
              <Route path="/venues/:venueId" element={<VenueDetailPage />} />
              <Route path="/notices" element={<NoticesPage />} />
              <Route path="/notices/:noticeId" element={<NoticeDetailPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/lost-and-found" element={<LostAndFoundPage />} />
              <Route path="/committee" element={<CommitteePage />} />
              <Route path="/accommodation" element={<AccommodationPage />} />
              <Route path="/rules-info" element={<RulesInfoPage />} />
              <Route path="/about" element={<AboutFestivalPage />} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/staff-login" element={<StaffAuthPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </MainLayout>
      </FestProvider>
    </BrowserRouter>
  );
};

export default App;
