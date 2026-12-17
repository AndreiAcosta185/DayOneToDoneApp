import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  FileText,
  FileUp,
  Flag,
  FolderOpen,
  HelpCircle,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SlantedHeader } from '../components/SlantedHeader';
import { TemplateHelpModal } from '../components/TemplateHelpModal';
import { GOOGLE_CLIENT_ID } from '../config/google';
import type {
  DailyEntry,
  ProfileSettings,
  TemplateRecord,
  ThemeMode,
} from '../types/ojt';
import {
  exportAllRecordsZip,
  testTemplatePlaceholders,
  triggerBlobDownload,
  type TemplateCheckResult,
} from '../utils/docxExport';
import { formatReadableDate, getTodayLocalISO } from '../utils/ojtMath';

interface BagScreenProps {
  profile: ProfileSettings;
  entries: DailyEntry[];
  onSaveProfile: (profile: ProfileSettings) => Promise<void>;
  darTemplate?: TemplateRecord;
  dtrTemplate?: TemplateRecord;
  onUploadTemplate: (type: 'dar' | 'dtr', file: File) => Promise<void>;
  onRemoveTemplate: (type: 'dar' | 'dtr') => Promise<void>;
  onExportBackup: () => Promise<string>;
  onImportBackup: (jsonText: string) => Promise<{ entriesCount: number }>;
  googleUserEmail: string | null;
  hasGoogleToken: boolean;
  isOnline: boolean;
  pendingQueueCount: number;
  onGoogleSignIn: () => Promise<void>;
  onGoogleReconnect: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onPickDriveFolder: (target: 'dar' | 'dtr') => Promise<void>;
  onSyncQueueNow: () => Promise<void>;
  onShowSnackbar: (message: string) => void;
}

type BagSheet =
  | null
  | 'profile'
  | 'templates'
  | 'holidays'
  | 'drive'
  | 'backup'
  | 'appearance';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const BagScreen: React.FC<BagScreenProps> = ({
  profile,
  entries,
  onSaveProfile,
  darTemplate,
  dtrTemplate,
  onUploadTemplate,
  onRemoveTemplate,
  onExportBackup,
  onImportBackup,
  googleUserEmail,
  hasGoogleToken,
  isOnline,
  pendingQueueCount,
  onGoogleSignIn,
  onGoogleReconnect,
  onGoogleSignOut,
  onPickDriveFolder,
  onSyncQueueNow,
  onShowSnackbar,
}) => {
  const [openSheet, setOpenSheet] = useState<BagSheet>(null);
  const [draft, setDraft] = useState<ProfileSettings>(profile);
  const [newHoliday, setNewHoliday] = useState('');

  const [darCheck, setDarCheck] = useState<TemplateCheckResult | null>(null);
  const [dtrCheck, setDtrCheck] = useState<TemplateCheckResult | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);

  const [backupError, setBackupError] = useState<string | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null);

  const darInputRef = useRef<HTMLInputElement>(null);
  const dtrInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const reduceMotion = Boolean(profile.reduceAnimations);

  const handleField = <K extends keyof ProfileSettings>(
    key: K,
    value: ProfileSettings[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const toggleWorkday = (dayIdx: number) => {
    setDraft((prev) => {
      const exists = prev.workdays.includes(dayIdx);
      const next = exists
        ? prev.workdays.filter((d) => d !== dayIdx)
        : [...prev.workdays, dayIdx].sort((a, b) => a - b);
      return { ...prev, workdays: next };
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({
      ...draft,
      requiredHours: Math.max(1, Number(draft.requiredHours) || 600),
      lunchHours: Math.max(0, Number(draft.lunchHours) || 0),
    });
    setOpenSheet(null);
    onShowSnackbar('Profile saved.');
  };

  const handleAddHoliday = async () => {
    if (!newHoliday || draft.holidays.includes(newHoliday)) return;
    const nextHolidays = [...draft.holidays, newHoliday].sort();
    const nextProfile = { ...draft, holidays: nextHolidays };
    setDraft(nextProfile);
    setNewHoliday('');
    await onSaveProfile(nextProfile);
    onShowSnackbar(`Added holiday ${formatReadableDate(newHoliday)}.`);
  };

  const handleRemoveHoliday = async (date: string) => {
    const nextProfile = {
      ...draft,
      holidays: draft.holidays.filter((h) => h !== date),
    };
    setDraft(nextProfile);
    await onSaveProfile(nextProfile);
  };

  const handleThemeSelect = async (theme: ThemeMode) => {
    const next = { ...draft, theme };
    setDraft(next);
    await onSaveProfile(next);
  };

  const handleToggleReduceMotion = async () => {
    const next = { ...profile, reduceAnimations: !profile.reduceAnimations };
    await onSaveProfile(next);
    onShowSnackbar(
      next.reduceAnimations ? 'Animations reduced.' : 'Full animations enabled.'
    );
  };

  const handleTemplateSelect = async (
    type: 'dar' | 'dtr',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onUploadTemplate(type, file);
    if (type === 'dar') setDarCheck(null);
    else setDtrCheck(null);
    onShowSnackbar(`Saved ${type.toUpperCase()} template.`);
  };

  const handleTestFill = (type: 'dar' | 'dtr') => {
    const tpl = type === 'dar' ? darTemplate : dtrTemplate;
    if (!tpl) return;
    const result = testTemplatePlaceholders(type, tpl.data, draft);
    if (type === 'dar') setDarCheck(result);
    else setDtrCheck(result);
  };

  const handleExportBackupClick = async () => {
    setBackupError(null);
    try {
      const json = await onExportBackup();
      const blob = new Blob([json], { type: 'application/json' });
      triggerBlobDownload(blob, `ojt-logbook-backup-${getTodayLocalISO()}.json`);
      onShowSnackbar('Backup JSON downloaded.');
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Failed to export backup.'
      );
    }
  };

  const handleDownloadAllZip = async () => {
    if (entries.length === 0) {
      setBackupError('Log at least one day before exporting all records.');
      return;
    }
    setZipBusy(true);
    setBackupError(null);
    try {
      const res = await exportAllRecordsZip(
        entries,
        profile,
        darTemplate?.data,
        dtrTemplate?.data
      );
      onShowSnackbar(`Downloaded ${res.fileCount} files in ${res.fileName}.`);
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Failed to package ZIP archive.'
      );
    } finally {
      setZipBusy(false);
    }
  };

  const handleImportFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      setPendingImportJson(text);
    } catch {
      setBackupError('Unable to read JSON file.');
    }
  };

  const executeBackupImport = async () => {
    if (!pendingImportJson) return;
    const payload = pendingImportJson;
    setPendingImportJson(null);
    try {
      const res = await onImportBackup(payload);
      onShowSnackbar(`Restored ${res.entriesCount} daily entries.`);
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Invalid backup JSON.'
      );
    }
  };

  const handleDriveAction = async (fn: () => Promise<void>) => {
    setDriveError(null);
    setDriveBusy(true);
    try {
      await fn();
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Google Drive error.'
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const tiles: Array<{
    id: Exclude<BagSheet, null>;
    title: string;
    subtitle: string;
    stripe: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'profile',
      title: 'Profile',
      subtitle: profile.name,
      stripe: 'bg-[#3D9BFF]',
      icon: User,
    },
    {
      id: 'templates',
      title: 'Templates',
      subtitle:
        darTemplate || dtrTemplate ? 'Custom .docx active' : 'Built-in navy',
      stripe: 'bg-[#FF8A3D]',
      icon: FileText,
    },
    {
      id: 'holidays',
      title: 'Holidays',
      subtitle: `${profile.holidays.length} scheduled dates`,
      stripe: 'bg-[#FF5A5F]',
      icon: Flag,
    },
    {
      id: 'drive',
      title: 'Drive Folders',
      subtitle: googleUserEmail ? 'Connected' : 'Not signed in',
      stripe: 'bg-[#4CD07D]',
      icon: FolderOpen,
    },
    {
      id: 'backup',
      title: 'Backup & ZIP',
      subtitle: 'JSON & all .docx',
      stripe: 'bg-[#FFD23F]',
      icon: Archive,
    },
    {
      id: 'appearance',
      title: 'Appearance',
      subtitle: `Theme: ${profile.theme}`,
      stripe: 'bg-[#3D9BFF]',
      icon: Palette,
    },
  ];

  const renderCheckBanner = (result: TemplateCheckResult | null) => {
    if (!result) return null;
    return (
      <div
        className={`rounded-[12px] p-3 text-xs space-y-1 border ${
          result.ok
            ? 'bg-[#4CD07D]/15 border-[#4CD07D] text-[#14183A] dark:text-[#6FE09A]'
            : 'bg-[#FFD23F]/20 border-[#FFD23F] text-[#14183A] dark:text-[#FFE07A]'
        }`}
      >
        <div className="flex items-center gap-1.5 font-extrabold">
          {result.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>
            {result.ok
              ? 'Test fill passed: all placeholders verified.'
              : 'Test fill found placeholder issues:'}
          </span>
        </div>
        {result.syntaxErrors.length > 0 && (
          <div>Syntax: {result.syntaxErrors.join(' · ')}</div>
        )}
        {result.missingTags.length > 0 && (
          <div>
            Missing: {result.missingTags.map((t) => `{${t}}`).join(', ')}
          </div>
        )}
        {result.unknownTags.length > 0 && (
          <div>
            Unknown: {result.unknownTags.map((t) => `{${t}}`).join(', ')}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SlantedHeader title="Bag" tone="warning" />
        <PWAInstallButton compact />
      </div>

      {/* Inventory Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => setOpenSheet(tile.id)}
              className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex text-left border border-slate-200/70 dark:border-white/10 hover:shadow-e2 active:scale-[0.97] transition-all min-h-[108px]"
            >
              <div className={`w-1.5 shrink-0 ${tile.stripe}`} />
              <div className="flex-1 p-3.5 flex flex-col justify-between min-w-0">
                <div className="w-10 h-10 rounded-[12px] bg-[#EEF5FF] dark:bg-[#1E2446] flex items-center justify-center text-[#3D9BFF] dark:text-[#6BB4FF]">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="mt-2 min-w-0">
                  <div className="font-display text-base font-extrabold text-[#14183A] dark:text-[#F4F6FF] truncate">
                    {tile.title}
                  </div>
                  <div className="text-xs font-semibold text-[#5A6080] dark:text-[#B5BAD6] truncate">
                    {tile.subtitle}
                  </div>
                </div>
              </div>
            </button>
          );
        })}

        {/* Direct Reduce Animations Tile */}
        <button
          type="button"
          onClick={handleToggleReduceMotion}
          aria-pressed={reduceMotion}
          className="col-span-2 lg:col-span-3 rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex text-left border border-slate-200/70 dark:border-white/10 active:scale-[0.99] transition-all min-h-[64px]"
        >
          <div className="w-1.5 shrink-0 bg-[#FF8A3D]" />
          <div className="flex-1 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#EEF5FF] dark:bg-[#1E2446] flex items-center justify-center text-[#FF8A3D] shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display text-base font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                  Reduce animations
                </div>
                <div className="text-xs font-semibold text-[#5A6080] dark:text-[#B5BAD6]">
                  Uses simple fades and disables confetti &amp; cloud drift
                </div>
              </div>
            </div>
            <span
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold shrink-0 ${
                reduceMotion
                  ? 'bg-[#4CD07D] text-[#14183A]'
                  : 'bg-[#EEF5FF] dark:bg-[#1E2446] text-[#5A6080] dark:text-[#B5BAD6]'
              }`}
            >
              {reduceMotion ? 'On' : 'Off'}
            </span>
          </div>
        </button>
      </div>

      {/* Bottom Sheet: Profile */}
      <BottomSheet
        open={openSheet === 'profile'}
        title="Profile & Schedule"
        onClose={() => setOpenSheet(null)}
        reduceMotion={reduceMotion}
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => handleField('name', e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              School
            </label>
            <input
              type="text"
              value={draft.school}
              onChange={(e) => handleField('school', e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-semibold"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
                Position
              </label>
              <input
                type="text"
                value={draft.position}
                onChange={(e) => handleField('position', e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
                Required Hours
              </label>
              <input
                type="number"
                min={1}
                value={draft.requiredHours}
                onChange={(e) =>
                  handleField('requiredHours', Number(e.target.value))
                }
                className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-extrabold tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              Office
            </label>
            <input
              type="text"
              value={draft.office}
              onChange={(e) => handleField('office', e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              Department / Team
            </label>
            <input
              type="text"
              value={draft.department}
              onChange={(e) => handleField('department', e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
                Default Time In
              </label>
              <input
                type="time"
                value={draft.defaultTimeIn}
                onChange={(e) => handleField('defaultTimeIn', e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
                Default Time Out
              </label>
              <input
                type="time"
                value={draft.defaultTimeOut}
                onChange={(e) => handleField('defaultTimeOut', e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-bold tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
                Lunch Start
              </label>
              <input
                type="time"
                value={draft.lunchStart}
                onChange={(e) => handleField('lunchStart', e.target.value)}
                className="w-full min-h-[48px] px-2 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
                Lunch End
              </label>
              <input
                type="time"
                value={draft.lunchEnd}
                onChange={(e) => handleField('lunchEnd', e.target.value)}
                className="w-full min-h-[48px] px-2 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
                Lunch Hrs
              </label>
              <input
                type="number"
                step="0.25"
                min={0}
                value={draft.lunchHours}
                onChange={(e) =>
                  handleField('lunchHours', Number(e.target.value))
                }
                className="w-full min-h-[48px] px-2.5 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-bold tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1.5">
              Workdays
            </span>
            <div className="grid grid-cols-7 gap-1">
              {WEEKDAY_LABELS.map((lbl, idx) => {
                const active = draft.workdays.includes(idx);
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => toggleWorkday(idx)}
                    className={`min-h-[44px] rounded-[12px] text-xs font-extrabold ${
                      active
                        ? 'bg-[#3D9BFF] text-white'
                        : 'bg-[#EEF5FF] dark:bg-[#1E2446] text-[#5A6080] dark:text-[#B5BAD6]'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              OJT Start Date
            </label>
            <input
              type="date"
              value={draft.startDate}
              onChange={(e) => handleField('startDate', e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-bold tabular-nums"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[56px] rounded-full bg-[#4CD07D] hover:bg-[#3dc26e] text-[#14183A] font-display text-lg font-extrabold active:scale-[0.96] transition-all"
          >
            Save Profile
          </button>
        </form>
      </BottomSheet>

      {/* Bottom Sheet: Templates */}
      <BottomSheet
        open={openSheet === 'templates'}
        title="Word Templates (.docx)"
        onClose={() => setOpenSheet(null)}
        reduceMotion={reduceMotion}
      >
        <input
          ref={darInputRef}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => handleTemplateSelect('dar', e)}
        />
        <input
          ref={dtrInputRef}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => handleTemplateSelect('dtr', e)}
        />

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#5A6080] dark:text-[#B5BAD6]">
              Keep your exact Word layout and logos. Built-in dark-navy export
              is used if none uploaded.
            </p>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[44px] px-3.5 rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] text-xs font-extrabold text-[#3D9BFF] dark:text-[#6BB4FF] flex items-center gap-1.5 shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Help</span>
            </button>
          </div>

          {/* DAR */}
          <div className="rounded-[16px] bg-[#EEF5FF]/70 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] p-3.5 space-y-2.5">
            <div className="text-sm font-extrabold">
              DAR Template:{' '}
              <span className="font-semibold text-[#5A6080] dark:text-[#B5BAD6]">
                {darTemplate ? darTemplate.fileName : 'Built-in'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => darInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-full bg-[#3D9BFF] text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <FileUp className="w-4 h-4" />
                <span>{darTemplate ? 'Replace' : 'Upload .docx'}</span>
              </button>
              {darTemplate && (
                <>
                  <button
                    type="button"
                    onClick={() => handleTestFill('dar')}
                    className="min-h-[44px] px-4 rounded-full bg-[#FFD23F] text-[#14183A] text-xs font-extrabold"
                  >
                    Test fill
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDarCheck(null);
                      onRemoveTemplate('dar');
                    }}
                    className="min-h-[44px] px-4 rounded-full bg-[#FF5A5F]/15 text-[#FF5A5F] text-xs font-extrabold"
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
            {renderCheckBanner(darCheck)}
          </div>

          {/* DTR */}
          <div className="rounded-[16px] bg-[#EEF5FF]/70 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] p-3.5 space-y-2.5">
            <div className="text-sm font-extrabold">
              DTR Template:{' '}
              <span className="font-semibold text-[#5A6080] dark:text-[#B5BAD6]">
                {dtrTemplate ? dtrTemplate.fileName : 'Built-in'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => dtrInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-full bg-[#3D9BFF] text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <FileUp className="w-4 h-4" />
                <span>{dtrTemplate ? 'Replace' : 'Upload .docx'}</span>
              </button>
              {dtrTemplate && (
                <>
                  <button
                    type="button"
                    onClick={() => handleTestFill('dtr')}
                    className="min-h-[44px] px-4 rounded-full bg-[#FFD23F] text-[#14183A] text-xs font-extrabold"
                  >
                    Test fill
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDtrCheck(null);
                      onRemoveTemplate('dtr');
                    }}
                    className="min-h-[44px] px-4 rounded-full bg-[#FF5A5F]/15 text-[#FF5A5F] text-xs font-extrabold"
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
            {renderCheckBanner(dtrCheck)}
          </div>
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Holidays */}
      <BottomSheet
        open={openSheet === 'holidays'}
        title="Holidays"
        onClose={() => setOpenSheet(null)}
        reduceMotion={reduceMotion}
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="date"
              value={newHoliday}
              onChange={(e) => setNewHoliday(e.target.value)}
              className="flex-1 min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] text-sm font-bold tabular-nums"
            />
            <button
              type="button"
              onClick={handleAddHoliday}
              disabled={!newHoliday}
              className="min-h-[48px] px-5 rounded-full bg-[#3D9BFF] text-white text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/10 rounded-[16px] border border-slate-200 dark:border-white/10">
            {draft.holidays.map((date) => (
              <div
                key={date}
                className="px-3.5 py-2.5 flex items-center justify-between text-sm font-bold"
              >
                <span>{formatReadableDate(date)}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveHoliday(date)}
                  aria-label={`Remove holiday ${date}`}
                  className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[#FF5A5F] hover:bg-[#FF5A5F]/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Google Drive Folders */}
      <BottomSheet
        open={openSheet === 'drive'}
        title="Google Drive Folders"
        onClose={() => setOpenSheet(null)}
        reduceMotion={reduceMotion}
      >
        <div className="space-y-4">
          <div className="text-xs text-[#5A6080] dark:text-[#B5BAD6]">
            Client ID: <span className="font-mono">{GOOGLE_CLIENT_ID.slice(0, 18)}…</span>
          </div>

          {!googleUserEmail ? (
            <GoogleSignInButton
              onClick={() => handleDriveAction(onGoogleSignIn)}
              disabled={driveBusy || !isOnline}
            />
          ) : (
            <div className="rounded-[16px] bg-[#EEF5FF]/70 dark:bg-[#1E2446] p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold">{googleUserEmail}</div>
                <div className="text-xs text-[#5A6080] dark:text-[#B5BAD6]">
                  {hasGoogleToken ? 'Session active' : 'Refreshes on demand'}
                </div>
              </div>
              <div className="flex gap-2">
                {!hasGoogleToken && (
                  <button
                    type="button"
                    onClick={() => handleDriveAction(onGoogleReconnect)}
                    disabled={driveBusy || !isOnline}
                    className="min-h-[40px] px-3 rounded-full bg-[#3D9BFF] text-white text-xs font-extrabold"
                  >
                    Authorize
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDriveAction(onGoogleSignOut)}
                  disabled={driveBusy}
                  className="min-h-[40px] px-3 rounded-full bg-white dark:bg-[#262C52] text-xs font-extrabold flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => handleDriveAction(() => onPickDriveFolder('dar'))}
              disabled={driveBusy || !isOnline}
              className="w-full min-h-[54px] px-4 rounded-[16px] bg-[#EEF5FF] dark:bg-[#1E2446] flex items-center justify-between gap-3 text-left disabled:opacity-50"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                  DAR document folder
                </div>
                <div className="text-sm font-extrabold truncate">
                  {profile.darFolderName || 'Tap to choose folder'}
                </div>
              </div>
              <FolderOpen className="w-5 h-5 text-[#3D9BFF] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleDriveAction(() => onPickDriveFolder('dtr'))}
              disabled={driveBusy || !isOnline}
              className="w-full min-h-[54px] px-4 rounded-[16px] bg-[#EEF5FF] dark:bg-[#1E2446] flex items-center justify-between gap-3 text-left disabled:opacity-50"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                  Daily Time Record folder
                </div>
                <div className="text-sm font-extrabold truncate">
                  {profile.dtrFolderName || 'Tap to choose folder'}
                </div>
              </div>
              <FolderOpen className="w-5 h-5 text-[#4CD07D] shrink-0" />
            </button>
          </div>

          {pendingQueueCount > 0 && (
            <button
              type="button"
              onClick={() => handleDriveAction(onSyncQueueNow)}
              disabled={!isOnline || driveBusy}
              className="w-full min-h-[48px] rounded-full bg-[#FFD23F] text-[#14183A] text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Sync {pendingQueueCount} queued upload(s)</span>
            </button>
          )}

          {driveError && (
            <div className="rounded-[12px] bg-[#FF5A5F]/15 border border-[#FF5A5F] p-3 text-xs font-bold text-[#B82025] dark:text-[#FF8084]">
              {driveError}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Backup & ZIP */}
      <BottomSheet
        open={openSheet === 'backup'}
        title="Backup & Records"
        onClose={() => setOpenSheet(null)}
        reduceMotion={reduceMotion}
      >
        <input
          ref={backupInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportFileChange}
        />

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleDownloadAllZip}
            disabled={zipBusy}
            className="w-full min-h-[54px] rounded-full bg-[#FF8A3D] hover:bg-[#eb7a30] text-white font-display text-base font-extrabold flex items-center justify-center gap-2 active:scale-[0.96] transition-all disabled:opacity-50"
          >
            <Archive className="w-5 h-5" />
            <span>
              {zipBusy ? 'Packaging ZIP...' : 'Download all records (ZIP)'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportBackupClick}
            className="w-full min-h-[52px] rounded-full bg-[#3D9BFF] text-white font-display text-base font-extrabold flex items-center justify-center gap-2 active:scale-[0.96] transition-all"
          >
            <Download className="w-5 h-5" />
            <span>Export backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="w-full min-h-[52px] rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] font-display text-base font-extrabold flex items-center justify-center gap-2 active:scale-[0.96] transition-all"
          >
            <Upload className="w-5 h-5" />
            <span>Import backup (JSON)</span>
          </button>

          {backupError && (
            <div className="rounded-[12px] bg-[#FF5A5F]/15 border border-[#FF5A5F] p-3 text-xs font-bold text-[#B82025] dark:text-[#FF8084]">
              {backupError}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Appearance */}
      <BottomSheet
        open={openSheet === 'appearance'}
        title="Appearance"
        onClose={() => setOpenSheet(null)}
        reduceMotion={reduceMotion}
      >
        <div className="space-y-4">
          <div>
            <span className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-2">
              Theme
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { mode: 'light', label: 'Light', icon: Sun },
                  { mode: 'dark', label: 'Dark', icon: Moon },
                  { mode: 'system', label: 'System', icon: Monitor },
                ] as const
              ).map(({ mode, label, icon: ModeIcon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleThemeSelect(mode)}
                  className={`min-h-[48px] rounded-full text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                    draft.theme === mode
                      ? 'bg-[#3D9BFF] text-white'
                      : 'bg-[#EEF5FF] dark:bg-[#1E2446] text-[#5A6080] dark:text-[#B5BAD6]'
                  }`}
                >
                  <ModeIcon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleReduceMotion}
            className="w-full min-h-[52px] px-4 rounded-[16px] bg-[#EEF5FF] dark:bg-[#1E2446] flex items-center justify-between text-sm font-extrabold"
          >
            <span>Reduce animations</span>
            <span
              className={`px-3 py-1 rounded-full text-xs ${
                reduceMotion
                  ? 'bg-[#4CD07D] text-[#14183A]'
                  : 'bg-white dark:bg-[#262C52] text-[#5A6080] dark:text-[#B5BAD6]'
              }`}
            >
              {reduceMotion ? 'On' : 'Off'}
            </span>
          </button>

          <PWAInstallButton />
        </div>
      </BottomSheet>

      <TemplateHelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        hasDarTemplate={Boolean(darTemplate)}
        hasDtrTemplate={Boolean(dtrTemplate)}
        darCheck={darCheck}
        dtrCheck={dtrCheck}
        onTestFill={handleTestFill}
      />

      <ConfirmDialog
        open={Boolean(pendingImportJson)}
        title="Restore backup from JSON?"
        description="This updates your profile and merges or overwrites matching dates stored on this device."
        confirmLabel="Restore"
        onCancel={() => setPendingImportJson(null)}
        onConfirm={executeBackupImport}
      />
    </div>
  );
};
