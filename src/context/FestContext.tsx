import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  completeInitialPasswordChange,
  observeAllStaff,
  observeAppConfig,
  observeAuditLogs,
  observeContingents,
  observeDriveGalleryUrl,
  observeEmergencyContacts,
  observeEvents,
  observeGallery,
  observeHighlights,
  observeImportBatches,
  observeNotices,
  observeParticipants,
  observeStaffMember,
  observeVenues,
  recordStaffLoginTimestamp,
} from '../lib/festRepository';
import { getStrings, type LanguageCode } from '../i18n/strings';
import {
  parseStaffRole,
  RoleGuard,
  UserIdMapper,
  type AppConfig,
  type AuditLogEntry,
  type Contingent,
  type EmergencyContact,
  type FestEvent,
  type GalleryItem,
  type Highlight,
  type ImportBatchRecord,
  type Notice,
  type ParticipantRecord,
  type StaffMember,
  type StaffSessionState,
  type Venue,
} from '../types/fest';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface LocalUserPrefs {
  savedEventIds: string[];
  readNoticeIds: string[];
  languageCode: LanguageCode;
  themeMode: ThemeMode;
  myContingentId: string | null;
  failedStaffAttempts: number;
  lockoutUntilMillis: number;
  staffLastActiveMillis: number;
}

const PREFS_STORAGE_KEY = 'aiu_youth_fest_prefs_v1';
const INACTIVITY_TIMEOUT_MS = 12 * 60 * 60 * 1000;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

const DEFAULT_PREFS: LocalUserPrefs = {
  savedEventIds: [],
  readNoticeIds: [],
  languageCode: 'en',
  themeMode: 'system',
  myContingentId: null,
  failedStaffAttempts: 0,
  lockoutUntilMillis: 0,
  staffLastActiveMillis: 0,
};

function loadPrefs(): LocalUserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export interface UiCollectionState<T> {
  status: 'loading' | 'success' | 'error';
  data: T[];
  error?: string;
}

interface FestContextValue {
  prefs: LocalUserPrefs;
  strings: ReturnType<typeof getStrings>;
  eventsState: UiCollectionState<FestEvent>;
  venuesState: UiCollectionState<Venue>;
  noticesState: UiCollectionState<Notice>;
  contingentsState: UiCollectionState<Contingent>;
  emergencyContactsState: UiCollectionState<EmergencyContact>;
  highlightsState: UiCollectionState<Highlight>;
  galleryState: UiCollectionState<GalleryItem>;
  driveGalleryUrl: string;
  appConfig: AppConfig;
  unreadNoticesCount: number;
  staffSession: StaffSessionState;
  staffList: StaffMember[];
  auditLogs: AuditLogEntry[];
  participantsList: ParticipantRecord[];
  importBatches: ImportBatchRecord[];
  staffLoginBanner: { message: string; isError: boolean } | null;
  prefilledStaffUserId: string | null;
  toastMessage: string | null;
  showMessage: (msg: string) => void;
  setLanguage: (lang: LanguageCode) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setMyContingent: (id: string | null) => void;
  toggleSavedEvent: (event: FestEvent, venueName: string) => void;
  markNoticeRead: (noticeId: string) => void;
  markAllNoticesRead: (notices: Notice[]) => void;
  signInWithUserId: (rawUserId: string, password: string) => Promise<void>;
  completePasswordChange: (newPassword: string) => Promise<void>;
  signOutStaff: () => void;
  clearDeniedState: () => void;
  clearStaffLoginBanner: () => void;
  clearPrefilledStaffUserId: () => void;
}

const FestContext = createContext<FestContextValue | null>(null);

export const FestProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<LocalUserPrefs>(loadPrefs);
  const [eventsState, setEventsState] = useState<UiCollectionState<FestEvent>>({ status: 'loading', data: [] });
  const [venuesState, setVenuesState] = useState<UiCollectionState<Venue>>({ status: 'loading', data: [] });
  const [noticesState, setNoticesState] = useState<UiCollectionState<Notice>>({ status: 'loading', data: [] });
  const [contingentsState, setContingentsState] = useState<UiCollectionState<Contingent>>({ status: 'loading', data: [] });
  const [emergencyContactsState, setEmergencyContactsState] = useState<UiCollectionState<EmergencyContact>>({
    status: 'loading',
    data: [],
  });
  const [highlightsState, setHighlightsState] = useState<UiCollectionState<Highlight>>({ status: 'loading', data: [] });
  const [galleryState, setGalleryState] = useState<UiCollectionState<GalleryItem>>({ status: 'loading', data: [] });
  const [driveGalleryUrl, setDriveGalleryUrl] = useState<string>('');
  const [appConfig, setAppConfig] = useState<AppConfig>({
    id: 'maintenance',
    maintenanceMode: false,
    bannerMessage: '',
    minSupportedVersionCode: 1,
    updatedBy: '',
  });

  const [staffSession, setStaffSession] = useState<StaffSessionState>({ kind: 'public' });
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [participantsList, setParticipantsList] = useState<ParticipantRecord[]>([]);
  const [importBatches, setImportBatches] = useState<ImportBatchRecord[]>([]);
  const [staffLoginBanner, setStaffLoginBanner] = useState<{ message: string; isError: boolean } | null>(null);
  const [prefilledStaffUserId, setPrefilledStaffUserId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const strings = useMemo(() => getStrings(prefs.languageCode), [prefs.languageCode]);

  const updatePrefs = useCallback((updater: (prev: LocalUserPrefs) => LocalUserPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const showMessage = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Force light theme only (dark mode removed)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
  }, []);

  // Subscribe to public streams
  useEffect(() => {
    const unsubs = [
      observeEvents(
        (data) => setEventsState({ status: 'success', data }),
        (error) => setEventsState({ status: 'error', data: [], error }),
      ),
      observeVenues(
        (data) => setVenuesState({ status: 'success', data }),
        (error) => setVenuesState({ status: 'error', data: [], error }),
      ),
      observeNotices(
        (data) => setNoticesState({ status: 'success', data }),
        (error) => setNoticesState({ status: 'error', data: [], error }),
      ),
      observeContingents(
        (data) => setContingentsState({ status: 'success', data }),
        (error) => setContingentsState({ status: 'error', data: [], error }),
      ),
      observeEmergencyContacts(
        (data) => setEmergencyContactsState({ status: 'success', data }),
        (error) => setEmergencyContactsState({ status: 'error', data: [], error }),
      ),
      observeHighlights(
        (data) => setHighlightsState({ status: 'success', data }),
        (error) => setHighlightsState({ status: 'error', data: [], error }),
      ),
      observeGallery(
        (data) => setGalleryState({ status: 'success', data }),
        (error) => setGalleryState({ status: 'error', data: [], error }),
      ),
      observeAppConfig(setAppConfig),
      observeDriveGalleryUrl(setDriveGalleryUrl),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  // Auth & privileged streams
  useEffect(() => {
    if (!supabase) return;
    let unsubStaff: (() => void) | null = null;
    let unsubPrivileged: Array<() => void> = [];

    const cleanupPrivileged = () => {
      unsubPrivileged.forEach((u) => u());
      unsubPrivileged = [];
      setStaffList([]);
      setAuditLogs([]);
      setParticipantsList([]);
      setImportBatches([]);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      unsubStaff?.();
      unsubStaff = null;
      cleanupPrivileged();

      if (!user) {
        setStaffSession((prev) => (prev.kind === 'denied' ? prev : { kind: 'public' }));
        return;
      }

      const currentPrefs = loadPrefs();
      if (
        currentPrefs.staffLastActiveMillis > 0 &&
        Date.now() - currentPrefs.staffLastActiveMillis > INACTIVITY_TIMEOUT_MS
      ) {
        updatePrefs((p) => ({ ...p, staffLastActiveMillis: 0 }));
        setStaffSession({ kind: 'denied', message: 'Staff session expired after 12 hours of inactivity.' });
        supabase?.auth.signOut().catch(() => undefined);
        return;
      }

      setStaffSession({ kind: 'checking' });
      unsubStaff = observeStaffMember(user.id, (member) => {
        if (!member) {
          setStaffSession({
            kind: 'denied',
            message: 'This account is not registered as festival staff. Contact the development team.',
          });
          supabase?.auth.signOut().catch(() => undefined);
          return;
        }
        if (member.disabled) {
          setStaffSession({
            kind: 'denied',
            message: 'Your staff account is currently disabled. Contact the development team.',
          });
          supabase?.auth.signOut().catch(() => undefined);
          return;
        }

        const role = parseStaffRole(member.role);
        updatePrefs((p) => ({
          ...p,
          failedStaffAttempts: 0,
          lockoutUntilMillis: 0,
          staffLastActiveMillis: Date.now(),
        }));
        recordStaffLoginTimestamp(user.id);
        setStaffSession({
          kind: 'authenticated',
          uid: user.id,
          staff: member,
          role,
          requiresPasswordChange: Boolean(member.mustChangePassword),
        });

        cleanupPrivileged();
        if (RoleGuard.canManageParticipants(role, member.disabled)) {
          unsubPrivileged.push(observeParticipants(setParticipantsList));
          unsubPrivileged.push(observeImportBatches(setImportBatches));
        }
        if (RoleGuard.canManageStaffAccounts(role, member.disabled)) {
          unsubPrivileged.push(observeAllStaff(setStaffList));
        }
        if (RoleGuard.canViewAuditLog(role, member.disabled)) {
          unsubPrivileged.push(observeAuditLogs(setAuditLogs));
        }
      });
    });

    return () => {
      subscription.unsubscribe();
      unsubStaff?.();
      cleanupPrivileged();
    };
  }, [updatePrefs]);

  const unreadNoticesCount = useMemo(() => {
    if (noticesState.status !== 'success') return 0;
    const readSet = new Set(prefs.readNoticeIds);
    return noticesState.data.filter((n) => !readSet.has(n.id)).length;
  }, [noticesState, prefs.readNoticeIds]);

  const setLanguage = useCallback(
    (languageCode: LanguageCode) => updatePrefs((p) => ({ ...p, languageCode })),
    [updatePrefs],
  );

  const setThemeMode = useCallback(
    (themeMode: ThemeMode) => updatePrefs((p) => ({ ...p, themeMode })),
    [updatePrefs],
  );

  const setMyContingent = useCallback(
    (myContingentId: string | null) => {
      updatePrefs((p) => ({ ...p, myContingentId }));
      if (myContingentId) showMessage(strings.my_contingent_active);
    },
    [updatePrefs, showMessage, strings.my_contingent_active],
  );

  const toggleSavedEvent = useCallback(
    (event: FestEvent, venueName: string) => {
      const currentlySaved = prefs.savedEventIds.includes(event.id);
      updatePrefs((p) => ({
        ...p,
        savedEventIds: currentlySaved
          ? p.savedEventIds.filter((id) => id !== event.id)
          : [...p.savedEventIds, event.id],
      }));
      if (!currentlySaved) {
        showMessage(`${strings.saved_in_schedule} (${venueName || event.title})`);
      } else {
        showMessage('Removed from My Schedule');
      }
    },
    [prefs.savedEventIds, updatePrefs, showMessage, strings.saved_in_schedule],
  );

  const markNoticeRead = useCallback(
    (noticeId: string) => {
      updatePrefs((p) =>
        p.readNoticeIds.includes(noticeId)
          ? p
          : { ...p, readNoticeIds: [...p.readNoticeIds, noticeId] },
      );
    },
    [updatePrefs],
  );

  const markAllNoticesRead = useCallback(
    (notices: Notice[]) => {
      const allIds = Array.from(new Set([...prefs.readNoticeIds, ...notices.map((n) => n.id)]));
      updatePrefs((p) => ({ ...p, readNoticeIds: allIds }));
      showMessage(strings.mark_all_read);
    },
    [prefs.readNoticeIds, updatePrefs, showMessage, strings.mark_all_read],
  );

  const signInWithUserId = useCallback(
    async (rawUserId: string, password: string) => {
      if (prefs.lockoutUntilMillis > Date.now()) {
        throw new Error('Too many failed attempts. Please wait before retrying.');
      }
      if (!supabase) { throw new Error('Supabase Auth is not configured.'); }
      const email = UserIdMapper.toAuthEmail(rawUserId);
      if (!password.trim()) {
        throw new Error('Please enter your password.');
      }
      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error;
        updatePrefs((p) => ({
          ...p,
          failedStaffAttempts: 0,
          lockoutUntilMillis: 0,
          staffLastActiveMillis: Date.now(),
        }));
      } catch (err) {
        updatePrefs((p) => {
          const attempts = p.failedStaffAttempts + 1;
          return {
            ...p,
            failedStaffAttempts: attempts,
            lockoutUntilMillis: attempts >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_DURATION_MS : 0,
          };
        });
        const code = (err as { code?: string })?.code || '';
        if (code.includes('user-disabled')) {
          throw new Error('Your staff account is disabled. Contact the development team.');
        }
        if (code.includes('too-many-requests')) {
          throw new Error('Too many login attempts. Please wait a few minutes and try again.');
        }
        if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
          throw new Error('Incorrect User ID or password.');
        }
        throw err;
      }
    },
    [prefs.lockoutUntilMillis, updatePrefs],
  );

  const completePasswordChange = useCallback(
    async (newPassword: string) => {
      if (newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters.');
      }
      if (!supabase) {
        throw new Error('Supabase Auth is not configured.');
      }
      const { data: userData } = await supabase.auth.getUser();
      const currentUser = userData.user;
      if (!currentUser) {
        throw new Error('No active staff session. Please sign in again.');
      }
      const currentUserId =
        staffSession.kind === 'authenticated'
          ? staffSession.staff.userId
          : UserIdMapper.fromSyntheticEmail(currentUser.email || '');

      const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
      if (pwErr) throw pwErr;
      await completeInitialPasswordChange(currentUser.id);
      setPrefilledStaffUserId(currentUserId || null);
      setStaffLoginBanner({ message: strings.password_updated_relogin, isError: false });
      updatePrefs((p) => ({ ...p, staffLastActiveMillis: 0 }));
      await supabase.auth.signOut();
      setStaffSession({ kind: 'public' });
    },
    [staffSession, strings.password_updated_relogin, updatePrefs],
  );

  const signOutStaff = useCallback(() => {
    updatePrefs((p) => ({ ...p, staffLastActiveMillis: 0 }));
    setStaffSession({ kind: 'public' });
    if (supabase) supabase.auth.signOut().catch(() => undefined);
  }, [updatePrefs]);

  const value: FestContextValue = {
    prefs,
    strings,
    eventsState,
    venuesState,
    noticesState,
    contingentsState,
    emergencyContactsState,
    highlightsState,
    galleryState,
    driveGalleryUrl,
    appConfig,
    unreadNoticesCount,
    staffSession,
    staffList,
    auditLogs,
    participantsList,
    importBatches,
    staffLoginBanner,
    prefilledStaffUserId,
    toastMessage,
    showMessage,
    setLanguage,
    setThemeMode,
    setMyContingent,
    toggleSavedEvent,
    markNoticeRead,
    markAllNoticesRead,
    signInWithUserId,
    completePasswordChange,
    signOutStaff,
    clearDeniedState: () => setStaffSession((p) => (p.kind === 'denied' ? { kind: 'public' } : p)),
    clearStaffLoginBanner: () => setStaffLoginBanner(null),
    clearPrefilledStaffUserId: () => setPrefilledStaffUserId(null),
  };

  return <FestContext.Provider value={value}>{children}</FestContext.Provider>;
};

export function useFest() {
  const ctx = useContext(FestContext);
  if (!ctx) throw new Error('useFest must be used inside FestProvider');
  return ctx;
}
