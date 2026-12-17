import { AnimatePresence, motion } from 'framer-motion';
import {
  Backpack,
  BookOpen,
  CalendarDays,
  Clock,
  Compass,
  Moon,
  RefreshCw,
  Sun,
  WifiOff,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AtmosphericBackground } from './components/AtmosphericBackground';
import { BottomSheet } from './components/BottomSheet';
import { CelebrationModal } from './components/CelebrationModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { Snackbar } from './components/Snackbar';
import { SyncStatusText } from './components/SyncStatusText';
import {
  deleteEntry,
  deleteTemplate,
  exportBackupJson,
  getAllDtrSync,
  getAllEntries,
  getProfileSettings,
  getSyncQueue,
  getTemplate,
  importBackupJson,
  saveEntry,
  saveProfileSettings,
  saveTemplate,
} from './db/indexedDb';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { BagScreen } from './screens/BagScreen';
import { FieldNotesScreen } from './screens/FieldNotesScreen';
import { JourneyScreen } from './screens/JourneyScreen';
import { TimeLogScreen } from './screens/TimeLogScreen';
import { TodayScreen } from './screens/TodayScreen';
import {
  ensureAccessToken,
  getCachedAccessToken,
  initGoogleAuth,
  requestGisAccessToken,
  signInWithGoogle,
  signOutGoogle,
} from './services/googleAuth';
import {
  DriveAuthError,
  processSyncQueue,
  syncDarDocument,
  syncDtrDocument,
} from './services/googleDrive';
import { openDriveFolderPicker } from './services/googlePicker';
import type {
  AppTab,
  DailyEntry,
  DriveSyncJob,
  DtrSyncRecord,
  ProfileSettings,
  SyncStatus,
  TemplateRecord,
} from './types/ojt';
import {
  exportAllRecordsZip,
  generateDarDocx,
  generateDtrDocx,
} from './utils/docxExport';
import {
  DEFAULT_PROFILE,
  formatLastSyncLabel,
  getCurrentYearMonth,
  getEarnedMilestones,
  getTodayLocalISO,
  getTotalRenderedHours,
} from './utils/ojtMath';

const TAB_ORDER: AppTab[] = [
  'today',
  'journey',
  'timelog',
  'fieldnotes',
  'bag',
];

interface SnackbarState {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [isLoaded, setIsLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [tabDirection, setTabDirection] = useState<number>(1);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayLocalISO);
  const [selectedMonth, setSelectedMonth] =
    useState<string>(getCurrentYearMonth);

  const [profile, setProfile] = useState<ProfileSettings>(DEFAULT_PROFILE);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [darTemplate, setDarTemplate] = useState<TemplateRecord | undefined>();
  const [dtrTemplate, setDtrTemplate] = useState<TemplateRecord | undefined>();
  const [dtrSyncList, setDtrSyncList] = useState<DtrSyncRecord[]>([]);
  const [syncQueue, setSyncQueue] = useState<DriveSyncJob[]>([]);

  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState<boolean>(false);

  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const [syncSheetOpen, setSyncSheetOpen] = useState(false);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const [celebratingMilestone, setCelebratingMilestone] = useState<
    number | null
  >(null);

  const [snackbar, setSnackbar] = useState<SnackbarState>({ message: null });
  const snackbarTimerRef = useRef<number | null>(null);

  const showSnackbar = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      if (snackbarTimerRef.current) {
        window.clearTimeout(snackbarTimerRef.current);
      }
      setSnackbar({ message, actionLabel, onAction });
      snackbarTimerRef.current = window.setTimeout(() => {
        setSnackbar({ message: null });
        snackbarTimerRef.current = null;
      }, 4500);
    },
    []
  );

  const dismissSnackbar = useCallback(() => {
    if (snackbarTimerRef.current) {
      window.clearTimeout(snackbarTimerRef.current);
      snackbarTimerRef.current = null;
    }
    setSnackbar({ message: null });
  }, []);

  useEffect(() => {
    return () => {
      if (snackbarTimerRef.current) {
        window.clearTimeout(snackbarTimerRef.current);
      }
    };
  }, []);

  const loadAllFromDb = useCallback(async () => {
    const [p, e, darT, dtrT, dtrSyncs, queue] = await Promise.all([
      getProfileSettings(),
      getAllEntries(),
      getTemplate('dar'),
      getTemplate('dtr'),
      getAllDtrSync(),
      getSyncQueue(),
    ]);
    setProfile(p);
    setEntries(e);
    setDarTemplate(darT);
    setDtrTemplate(dtrT);
    setDtrSyncList(dtrSyncs);
    setSyncQueue(queue);
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    loadAllFromDb();
  }, [loadAllFromDb]);

  const isDarkActive =
    profile.theme === 'dark' || (profile.theme === 'system' && systemDark);

  // Apply light/dark theme class to <html> and update PWA theme-color
  useEffect(() => {
    try {
      localStorage.setItem('ojt-theme-mode', profile.theme);
    } catch {
      // ignore storage errors
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      setSystemDark(media.matches);
      const dark =
        profile.theme === 'dark' ||
        (profile.theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', dark);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', dark ? '#14183A' : '#DCEBFF');
      }
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [profile.theme]);

  // Sync system prefers-reduced-motion + user setting
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystemReducedMotion(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const reduceMotion = Boolean(profile.reduceAnimations) || systemReducedMotion;

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  // Google Auth state listener
  useEffect(() => {
    const unsub = initGoogleAuth(({ user, hasToken }) => {
      setGoogleUserEmail(user?.email ?? user?.displayName ?? null);
      setHasGoogleToken(hasToken);
    });
    return unsub;
  }, []);

  // Automatically flush queued Drive uploads when coming back online
  const handleSyncQueueNow = useCallback(async () => {
    setIsSyncingQueue(true);
    try {
      const res = await processSyncQueue();
      setHasGoogleToken(Boolean(getCachedAccessToken()));
      if (res.processed > 0) {
        await loadAllFromDb();
        showSnackbar(
          `Synced ${res.processed} ${
            res.processed === 1 ? 'document' : 'documents'
          } to Drive.`
        );
      } else {
        setSyncQueue(await getSyncQueue());
      }
    } finally {
      setIsSyncingQueue(false);
    }
  }, [loadAllFromDb, showSnackbar]);

  useEffect(() => {
    if (isOnline && syncQueue.length > 0) {
      handleSyncQueueNow();
    }
  }, [isOnline, syncQueue.length, handleSyncQueueNow]);

  const switchTab = useCallback(
    (nextTab: AppTab) => {
      if (nextTab === activeTab) return;
      const prevIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = TAB_ORDER.indexOf(nextTab);
      setTabDirection(nextIdx >= prevIdx ? 1 : -1);
      setActiveTab(nextTab);
    },
    [activeTab]
  );

  const handleSaveProfile = async (next: ProfileSettings) => {
    await saveProfileSettings(next);
    setProfile(next);
  };

  const handleToggleLightDark = async () => {
    const nextTheme = isDarkActive ? 'light' : 'dark';
    const nextProfile: ProfileSettings = { ...profile, theme: nextTheme };
    await saveProfileSettings(nextProfile);
    setProfile(nextProfile);
    showSnackbar(
      nextTheme === 'dark' ? 'Dark mode enabled.' : 'Light mode enabled.'
    );
  };

  const handleSaveEntry = async (entry: DailyEntry) => {
    await saveEntry(entry);
    const updatedEntries = await getAllEntries();
    setEntries(updatedEntries);

    const totalHours = getTotalRenderedHours(updatedEntries);
    const earned = getEarnedMilestones(totalHours);
    const alreadyCelebrated = profile.celebratedMilestones ?? [];
    const newlyEarned = earned.filter((m) => !alreadyCelebrated.includes(m));

    if (newlyEarned.length > 0) {
      const highestNew = newlyEarned[newlyEarned.length - 1];
      const mergedCelebrated = Array.from(
        new Set([...alreadyCelebrated, ...earned])
      ).sort((a, b) => a - b);
      const updatedProfile: ProfileSettings = {
        ...profile,
        celebratedMilestones: mergedCelebrated,
      };
      await saveProfileSettings(updatedProfile);
      setProfile(updatedProfile);
      setCelebratingMilestone(highestNew);
    }
  };

  const handleDeleteEntry = async (date: string) => {
    await deleteEntry(date);
    setEntries(await getAllEntries());
    showSnackbar('Entry deleted.');
  };

  const handleUploadTemplate = async (type: 'dar' | 'dtr', file: File) => {
    const data = await file.arrayBuffer();
    const record: TemplateRecord = {
      type,
      fileName: file.name,
      data,
      uploadedAt: Date.now(),
    };
    await saveTemplate(record);
    if (type === 'dar') setDarTemplate(record);
    else setDtrTemplate(record);
  };

  const handleRemoveTemplate = async (type: 'dar' | 'dtr') => {
    await deleteTemplate(type);
    if (type === 'dar') setDarTemplate(undefined);
    else setDtrTemplate(undefined);
  };

  const handleImportBackup = async (jsonText: string) => {
    const res = await importBackupJson(jsonText);
    await loadAllFromDb();
    return res;
  };

  const getValidTokenOrPrompt = async (): Promise<string> => {
    let token = await ensureAccessToken();
    if (!token) {
      const res = await signInWithGoogle();
      token = res.accessToken;
      setGoogleUserEmail(res.user.email ?? res.user.displayName ?? null);
      setHasGoogleToken(true);
    } else {
      setHasGoogleToken(true);
    }
    return token;
  };

  const handleGoogleSignIn = async () => {
    const res = await signInWithGoogle();
    setGoogleUserEmail(res.user.email ?? res.user.displayName ?? null);
    setHasGoogleToken(true);
    await processSyncQueue(res.accessToken);
    await loadAllFromDb();
  };

  const handleGoogleReconnect = async () => {
    try {
      const token = await requestGisAccessToken();
      setHasGoogleToken(Boolean(token));
      await processSyncQueue(token);
      await loadAllFromDb();
    } catch {
      await handleGoogleSignIn();
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogle();
    setGoogleUserEmail(null);
    setHasGoogleToken(false);
  };

  const handlePickDriveFolder = async (target: 'dar' | 'dtr') => {
    const token = await getValidTokenOrPrompt();
    const folder = await openDriveFolderPicker(
      token,
      target === 'dar'
        ? 'Select your "DAR document" folder'
        : 'Select your "Daily Time Record" folder'
    );
    if (!folder) return;

    const updated: ProfileSettings =
      target === 'dar'
        ? { ...profile, darFolderId: folder.id, darFolderName: folder.name }
        : { ...profile, dtrFolderId: folder.id, dtrFolderName: folder.name };
    await saveProfileSettings(updated);
    setProfile(updated);
  };

  const handleSyncDarToDrive = async (date: string) => {
    const entry = entries.find((e) => e.date === date);
    if (!entry) return;
    if (!profile.darFolderId) {
      throw new Error('Select your "DAR document" folder in Bag first.');
    }
    const { blob, fileName } = await generateDarDocx(
      entry,
      profile,
      darTemplate?.data
    );
    const token = isOnline ? await getValidTokenOrPrompt() : null;
    try {
      await syncDarDocument({
        date,
        folderId: profile.darFolderId,
        fileName,
        blob,
        existingFileId: entry.darDriveFileId,
        accessToken: token,
      });
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setHasGoogleToken(false);
      }
      throw err;
    } finally {
      await loadAllFromDb();
    }
  };

  const handleSyncDtrToDrive = async (monthKey: string) => {
    if (!profile.dtrFolderId) {
      throw new Error('Select your "Daily Time Record" folder in Bag first.');
    }
    const { blob, fileName } = await generateDtrDocx(
      monthKey,
      entries,
      profile,
      dtrTemplate?.data
    );
    const token = isOnline ? await getValidTokenOrPrompt() : null;
    try {
      await syncDtrDocument({
        monthKey,
        folderId: profile.dtrFolderId,
        fileName,
        blob,
        accessToken: token,
      });
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setHasGoogleToken(false);
      }
      throw err;
    } finally {
      await loadAllFromDb();
    }
  };

  const handleDownloadAllZip = async () => {
    const res = await exportAllRecordsZip(
      entries,
      profile,
      darTemplate?.data,
      dtrTemplate?.data
    );
    showSnackbar(`Downloaded ${res.fileCount} files in ${res.fileName}.`);
  };

  const currentDtrSync = useMemo(
    () => dtrSyncList.find((r) => r.monthKey === selectedMonth),
    [dtrSyncList, selectedMonth]
  );

  const headerSyncStatus: SyncStatus = useMemo(() => {
    if (syncQueue.length > 0) return 'waiting_sync';
    if (
      profile.lastSyncAt ||
      entries.some((e) => e.syncStatus === 'synced_drive') ||
      dtrSyncList.some((r) => r.syncStatus === 'synced_drive')
    ) {
      return 'synced_drive';
    }
    return 'saved_phone';
  }, [syncQueue.length, profile.lastSyncAt, entries, dtrSyncList]);

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'today', label: 'Today', icon: Clock },
    { id: 'journey', label: 'Journey', icon: Compass },
    { id: 'timelog', label: 'Time Log', icon: CalendarDays },
    { id: 'fieldnotes', label: 'Field Notes', icon: BookOpen },
    { id: 'bag', label: 'Bag', icon: Backpack },
  ];

  const openDateInToday = (dateIso: string) => {
    setSelectedDate(dateIso);
    switchTab('today');
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#EEF5FF] dark:bg-[#1E2446] text-[#5A6080] dark:text-[#B5BAD6] font-display text-lg font-bold">
        Loading OJT Logbook…
      </div>
    );
  }

  return (
    <div className="relative min-h-screen text-[#14183A] dark:text-[#F4F6FF]">
      <AtmosphericBackground />

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/60 dark:border-white/10 bg-white/85 dark:bg-[#262C52]/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => switchTab('today')}
            className="font-display text-lg font-extrabold tracking-tight text-[#14183A] dark:text-[#F4F6FF] whitespace-nowrap shrink-0"
          >
            OJT Logbook
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`min-h-[40px] px-3.5 rounded-full text-sm font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all ${
                    active
                      ? 'bg-[#3D9BFF] text-white shadow-e1'
                      : 'text-[#5A6080] dark:text-[#B5BAD6] hover:bg-[#EEF5FF] dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleLightDark}
              aria-label={
                isDarkActive ? 'Switch to light mode' : 'Switch to dark mode'
              }
              aria-pressed={isDarkActive}
              title={
                isDarkActive ? 'Switch to light mode' : 'Switch to dark mode'
              }
              className="min-h-[40px] px-2.5 sm:px-3 rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] border border-slate-200/70 dark:border-white/10 text-[#14183A] dark:text-[#FFE07A] flex items-center gap-1.5 text-xs font-extrabold active:scale-[0.96] transition-all"
            >
              {isDarkActive ? (
                <Sun className="w-4 h-4 text-[#FFD23F] shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-[#3D9BFF] shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isDarkActive ? 'Dark' : 'Light'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSyncSheetOpen(true)}
              aria-label="View Drive sync status"
              className="min-h-[40px] px-3 rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] border border-slate-200/70 dark:border-white/10 flex items-center active:scale-[0.96] transition-transform"
            >
              <SyncStatusText status={headerSyncStatus} compact />
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#FFD23F] text-[#14183A] px-4 py-2 text-xs font-extrabold"
        >
          <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-center">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              You&apos;re offline. Your entries are saved on your phone and will
              sync later.
            </span>
          </div>
        </div>
      )}

      {/* Main Tab Viewport with Directional Slide Transition */}
      <main className="max-w-5xl mx-auto px-4 pt-5 pb-8 overflow-x-clip">
        <AnimatePresence mode="wait" custom={tabDirection}>
          <motion.div
            key={activeTab}
            custom={tabDirection}
            initial={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, x: tabDirection * 24 }
            }
            animate={
              reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }
            }
            exit={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, x: tabDirection * -24 }
            }
            transition={{
              duration: reduceMotion ? 0.15 : 0.22,
              ease: [0.2, 0, 0, 1],
            }}
          >
            {activeTab === 'today' && (
              <TodayScreen
                profile={profile}
                entries={entries}
                selectedDate={selectedDate}
                reduceMotion={reduceMotion}
                onSelectDate={setSelectedDate}
                onSaveEntry={handleSaveEntry}
                onShowSnackbar={showSnackbar}
              />
            )}

            {activeTab === 'journey' && (
              <JourneyScreen
                profile={profile}
                entries={entries}
                pendingQueueCount={syncQueue.length}
                isOnline={isOnline}
                reduceMotion={reduceMotion}
                onSyncNow={handleSyncQueueNow}
                onEditEntry={openDateInToday}
                onDeleteEntry={handleDeleteEntry}
                onGoToToday={() => switchTab('today')}
              />
            )}

            {activeTab === 'timelog' && (
              <TimeLogScreen
                profile={profile}
                entries={entries}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                dtrTemplate={dtrTemplate}
                dtrSyncRecord={currentDtrSync}
                isOnline={isOnline}
                isGoogleSignedIn={Boolean(googleUserEmail)}
                reduceMotion={reduceMotion}
                onEditDate={openDateInToday}
                onSyncDtrToDrive={handleSyncDtrToDrive}
                onGoToBag={() => switchTab('bag')}
                onShowSnackbar={showSnackbar}
              />
            )}

            {activeTab === 'fieldnotes' && (
              <FieldNotesScreen
                profile={profile}
                entries={entries}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                darTemplate={darTemplate}
                isOnline={isOnline}
                isGoogleSignedIn={Boolean(googleUserEmail)}
                reduceMotion={reduceMotion}
                onEditInToday={openDateInToday}
                onSyncDarToDrive={handleSyncDarToDrive}
                onGoToBag={() => switchTab('bag')}
                onShowSnackbar={showSnackbar}
              />
            )}

            {activeTab === 'bag' && (
              <BagScreen
                profile={profile}
                entries={entries}
                onSaveProfile={handleSaveProfile}
                darTemplate={darTemplate}
                dtrTemplate={dtrTemplate}
                onUploadTemplate={handleUploadTemplate}
                onRemoveTemplate={handleRemoveTemplate}
                onExportBackup={exportBackupJson}
                onImportBackup={handleImportBackup}
                googleUserEmail={googleUserEmail}
                hasGoogleToken={hasGoogleToken}
                isOnline={isOnline}
                pendingQueueCount={syncQueue.length}
                onGoogleSignIn={handleGoogleSignIn}
                onGoogleReconnect={handleGoogleReconnect}
                onGoogleSignOut={handleGoogleSignOut}
                onPickDriveFolder={handlePickDriveFolder}
                onSyncQueueNow={handleSyncQueueNow}
                onShowSnackbar={showSnackbar}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Fixed 5-Tab Bottom Navigation (Mobile & Tablet) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#262C52]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-white/10 pb-safe shadow-e2"
      >
        <div className="grid grid-cols-5 h-[66px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  active
                    ? 'text-[#3D9BFF] dark:text-[#6BB4FF]'
                    : 'text-[#5A6080] dark:text-[#B5BAD6]'
                }`}
              >
                <span
                  className={`px-3 py-0.5 rounded-full transition-colors ${
                    active ? 'bg-[#3D9BFF]/15' : ''
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                </span>
                <span className="text-[11px] font-extrabold tracking-tight leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Header Sync Status Bottom Sheet */}
      <BottomSheet
        open={syncSheetOpen}
        title="Drive Sync Status"
        onClose={() => setSyncSheetOpen(false)}
        reduceMotion={reduceMotion}
      >
        <div className="space-y-4">
          <div className="rounded-[16px] bg-[#EEF5FF] dark:bg-[#1E2446] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                Current status
              </span>
              <SyncStatusText status={headerSyncStatus} />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                Last Drive sync
              </span>
              <span
                aria-live="polite"
                className="font-extrabold text-[#14183A] dark:text-[#F4F6FF]"
              >
                {formatLastSyncLabel(profile.lastSyncAt)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                Pending uploads
              </span>
              <span className="font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF]">
                {syncQueue.length}
              </span>
            </div>
          </div>

          <div
            aria-live="polite"
            className="text-xs font-semibold text-[#5A6080] dark:text-[#B5BAD6]"
          >
            {!isOnline
              ? "You're offline. Changes remain safely stored on your phone until you reconnect."
              : googleUserEmail
                ? `Connected as ${googleUserEmail}.`
                : 'Sign in with Google in Bag to sync Word documents to Drive.'}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={!isOnline || isSyncingQueue || syncQueue.length === 0}
              onClick={handleSyncQueueNow}
              className="flex-1 min-h-[52px] rounded-full bg-[#3D9BFF] hover:bg-[#2789f2] text-white font-display text-base font-extrabold flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.96] transition-all"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncingQueue ? 'animate-spin' : ''}`}
              />
              <span>{isSyncingQueue ? 'Syncing...' : 'Sync now'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSyncSheetOpen(false);
                switchTab('bag');
              }}
              className="min-h-[52px] px-5 rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] font-display text-base font-extrabold active:scale-[0.96] transition-all"
            >
              Open Bag
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Milestone & 600-Hour Celebration Modal */}
      <CelebrationModal
        milestoneHours={celebratingMilestone}
        reduceMotion={reduceMotion}
        onClose={() => setCelebratingMilestone(null)}
        onDownloadAllRecords={handleDownloadAllZip}
      />

      {/* Bottom Snackbar */}
      <Snackbar
        message={snackbar.message}
        actionLabel={snackbar.actionLabel}
        onAction={snackbar.onAction}
        onDismiss={dismissSnackbar}
        reduceMotion={reduceMotion}
      />
    </div>
  );
}
