import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CloudUpload,
  Download,
  Edit3,
  RefreshCw,
  Share2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SlantedHeader } from '../components/SlantedHeader';
import { SyncStatusText } from '../components/SyncStatusText';
import { TikoMascot } from '../components/TikoMascot';
import type { DailyEntry, ProfileSettings, TemplateRecord } from '../types/ojt';
import {
  generateDarDocx,
  shareDocxFile,
  triggerBlobDownload,
} from '../utils/docxExport';
import {
  formatDarHoursLabel,
  formatDateMMDDYYYY,
  formatHoursPlain,
  formatReadableDate,
  getDarFileName,
} from '../utils/ojtMath';

interface FieldNotesScreenProps {
  profile: ProfileSettings;
  entries: DailyEntry[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  darTemplate?: TemplateRecord;
  isOnline: boolean;
  isGoogleSignedIn: boolean;
  reduceMotion: boolean;
  onEditInToday: (date: string) => void;
  onSyncDarToDrive: (date: string) => Promise<void>;
  onGoToBag: () => void;
  onShowSnackbar: (message: string) => void;
}

export const FieldNotesScreen: React.FC<FieldNotesScreenProps> = ({
  profile,
  entries,
  selectedDate,
  onSelectDate,
  darTemplate,
  isOnline,
  isGoogleSignedIn,
  reduceMotion,
  onEditInToday,
  onSyncDarToDrive,
  onGoToBag,
  onShowSnackbar,
}) => {
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmDriveOpen, setConfirmDriveOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'export' | 'share' | 'drive' | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const activeDate = expandedDate ?? selectedDate;
  const activeEntry = useMemo(
    () => entries.find((e) => e.date === activeDate) ?? entries[0],
    [entries, activeDate]
  );

  const fileName = useMemo(
    () =>
      activeEntry
        ? getDarFileName(profile.name, activeEntry.date)
        : getDarFileName(profile.name, selectedDate),
    [profile.name, activeEntry, selectedDate]
  );

  const handleExport = async () => {
    if (!activeEntry) return;
    setBusyAction('export');
    setSheetError(null);
    try {
      const result = await generateDarDocx(
        activeEntry,
        profile,
        darTemplate?.data
      );
      triggerBlobDownload(result.blob, result.fileName);
      setExportOpen(false);
      onShowSnackbar(`Downloaded ${result.fileName}`);
    } catch (err) {
      setSheetError(
        err instanceof Error ? err.message : 'Failed to generate DAR.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    if (!activeEntry) return;
    setBusyAction('share');
    setSheetError(null);
    try {
      const result = await generateDarDocx(
        activeEntry,
        profile,
        darTemplate?.data
      );
      const outcome = await shareDocxFile(
        result.blob,
        result.fileName,
        `DAR - ${formatDateMMDDYYYY(activeEntry.date)}`
      );
      setExportOpen(false);
      onShowSnackbar(
        outcome === 'shared'
          ? `Shared ${result.fileName}`
          : `Downloaded ${result.fileName}`
      );
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setSheetError(
          err instanceof Error ? err.message : 'Unable to share document.'
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDriveClick = () => {
    if (!activeEntry) return;
    setSheetError(null);
    if (!profile.darFolderId) {
      setSheetError('Pick your "DAR document" folder in Bag first.');
      return;
    }
    if (isOnline && !isGoogleSignedIn) {
      setSheetError('Sign in with Google in Bag first.');
      return;
    }
    setConfirmDriveOpen(true);
  };

  const executeDriveSync = async () => {
    setConfirmDriveOpen(false);
    if (!activeEntry) return;
    setBusyAction('drive');
    setSheetError(null);
    try {
      await onSyncDarToDrive(activeEntry.date);
      setExportOpen(false);
      onShowSnackbar(
        isOnline
          ? `Synced ${fileName} to Drive.`
          : `Queued ${fileName} for Drive sync.`
      );
    } catch (err) {
      setSheetError(
        err instanceof Error ? err.message : 'Google Drive upload failed.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  if (entries.length === 0) {
    return (
      <div className="space-y-4 pb-24">
        <SlantedHeader title="Field Notes (DAR)" tone="accent" />
        <div className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 p-8 text-center space-y-4 border border-slate-200/70 dark:border-white/10">
          <div className="flex justify-center">
            <TikoMascot mood="sleepy" size={96} reduceMotion={reduceMotion} />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
              No field notes yet
            </h2>
            <p className="text-sm text-[#5A6080] dark:text-[#B5BAD6]">
              Save a daily entry on Today to generate your Daily Activity
              Reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onEditInToday(selectedDate)}
            className="min-h-[52px] px-6 rounded-full bg-[#3D9BFF] text-white font-display text-base font-extrabold active:scale-[0.96] transition-transform"
          >
            Log Today
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SlantedHeader
          title="Field Notes (DAR)"
          tone="accent"
          rightSlot={
            activeEntry && (
              <button
                type="button"
                onClick={() => {
                  setSheetError(null);
                  setExportOpen(true);
                }}
                className="min-h-[44px] px-4 rounded-full bg-[#3D9BFF] hover:bg-[#2789f2] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-e1 active:scale-[0.96] transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Export DAR</span>
              </button>
            )
          }
        />
      </div>

      <AnimatePresence mode="wait">
        {expandedDate && activeEntry ? (
          <motion.div
            key={`detail-${activeEntry.date}`}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setExpandedDate(null)}
                className="min-h-[48px] px-4 rounded-full bg-white dark:bg-[#262C52] shadow-e1 text-xs font-extrabold text-[#14183A] dark:text-[#F4F6FF] flex items-center gap-1.5 active:scale-[0.96] transition-transform"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>All Field Notes</span>
              </button>

              <button
                type="button"
                onClick={() => onEditInToday(activeEntry.date)}
                className="min-h-[48px] px-4 rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] text-xs font-extrabold text-[#3D9BFF] dark:text-[#6BB4FF] flex items-center gap-1.5 active:scale-[0.96] transition-transform"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit in Today</span>
              </button>
            </div>

            {/* Full DAR Document Card */}
            <section className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10">
              <div
                className={`w-1.5 shrink-0 ${
                  activeEntry.isIncomplete ? 'bg-[#FFD23F]' : 'bg-[#4CD07D]'
                }`}
              />
              <div className="flex-1 p-4 sm:p-5 space-y-4 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/10">
                  <div>
                    <h3 className="font-display text-xl font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                      Daily Activity Report (DAR)
                    </h3>
                    <div className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                      {fileName}
                    </div>
                  </div>
                  <SyncStatusText status={activeEntry.syncStatus} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                      Name
                    </div>
                    <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                      {profile.name}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                      Date
                    </div>
                    <div className="text-sm font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF]">
                      {formatDateMMDDYYYY(activeEntry.date)}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                      School
                    </div>
                    <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                      {profile.school}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                      Department / Team
                    </div>
                    <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                      {profile.department}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                      Hours Rendered
                    </div>
                    <div className="text-sm font-extrabold tabular-nums text-[#3D9BFF] dark:text-[#6BB4FF]">
                      {activeEntry.isIncomplete
                        ? '0 hours (Incomplete)'
                        : formatDarHoursLabel(activeEntry.hoursRendered)}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-[12px] border border-slate-200 dark:border-white/10">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#EEF5FF] dark:bg-[#1E2446] text-xs font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                        <th className="py-2.5 px-3">Project</th>
                        <th className="py-2.5 px-3">Task Description</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Remarks / Blockers</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10 text-sm">
                      {activeEntry.rows.map((row) => {
                        const done = row.status === 'Completed';
                        return (
                          <tr key={row.id}>
                            <td className="py-2.5 px-3 font-bold align-top">
                              {row.project || 'N/a'}
                            </td>
                            <td className="py-2.5 px-3 align-top whitespace-pre-wrap">
                              {row.task || 'N/a'}
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-extrabold ${
                                  done
                                    ? 'text-[#1B7A41] dark:text-[#6FE09A]'
                                    : 'text-[#1662B8] dark:text-[#6BB4FF]'
                                }`}
                              >
                                {done ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <RefreshCw className="w-3 h-3" />
                                )}
                                <span>{row.status}</span>
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[#5A6080] dark:text-[#B5BAD6] align-top">
                              {row.remarks || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </motion.div>
        ) : (
          <motion.div
            key="list-view"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            {entries.map((entry) => (
              <button
                key={entry.date}
                type="button"
                onClick={() => {
                  onSelectDate(entry.date);
                  setExpandedDate(entry.date);
                }}
                className="w-full text-left rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10 hover:shadow-e2 active:scale-[0.985] transition-all"
              >
                <div
                  className={`w-1.5 shrink-0 ${
                    entry.isIncomplete ? 'bg-[#FFD23F]' : 'bg-[#4CD07D]'
                  }`}
                />
                <div className="flex-1 p-4 flex items-center justify-between gap-3 min-w-0">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-display text-lg font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                        {formatReadableDate(entry.date)}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-[#3D9BFF] dark:text-[#6BB4FF]">
                        {entry.isIncomplete
                          ? 'Incomplete'
                          : `${formatHoursPlain(entry.hoursRendered)} hrs`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                      <span>
                        {entry.rows.length}{' '}
                        {entry.rows.length === 1 ? 'task' : 'tasks'}
                      </span>
                      <SyncStatusText status={entry.syncStatus} />
                    </div>
                  </div>

                  <ChevronRight className="w-5 h-5 text-[#5A6080] dark:text-[#B5BAD6] shrink-0" />
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <BottomSheet
        open={exportOpen}
        title="Export DAR"
        onClose={() => setExportOpen(false)}
        reduceMotion={reduceMotion}
      >
        <div className="space-y-3">
          <div className="rounded-[12px] bg-[#EEF5FF] dark:bg-[#1E2446] p-3 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#14183A] dark:text-[#F4F6FF] truncate">
              {fileName}
            </span>
            {activeEntry && <SyncStatusText status={activeEntry.syncStatus} />}
          </div>

          {sheetError && (
            <div className="rounded-[12px] bg-[#FF5A5F]/15 border border-[#FF5A5F] p-3 text-xs font-bold text-[#B82025] dark:text-[#FF8084] flex items-center justify-between gap-2">
              <span>{sheetError}</span>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onGoToBag();
                }}
                className="underline shrink-0"
              >
                Open Bag
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleExport}
            disabled={busyAction !== null}
            className="w-full min-h-[54px] rounded-full bg-[#3D9BFF] hover:bg-[#2789f2] active:scale-[0.96] text-white font-display text-base font-extrabold flex items-center justify-center gap-2 transition-all"
          >
            <Download className="w-5 h-5" />
            <span>Download Word (.docx)</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            disabled={busyAction !== null}
            className="w-full min-h-[54px] rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] font-display text-base font-extrabold flex items-center justify-center gap-2 active:scale-[0.96] transition-all"
          >
            <Share2 className="w-5 h-5" />
            <span>Share from Phone</span>
          </button>

          <button
            type="button"
            onClick={handleDriveClick}
            disabled={busyAction !== null}
            className="w-full min-h-[54px] rounded-full bg-[#4CD07D] hover:bg-[#3dc26e] text-[#14183A] font-display text-base font-extrabold flex items-center justify-center gap-2 active:scale-[0.96] transition-all"
          >
            <CloudUpload className="w-5 h-5" />
            <span>
              {busyAction === 'drive'
                ? 'Syncing to Drive...'
                : 'Save to Google Drive'}
            </span>
          </button>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirmDriveOpen}
        title={
          activeEntry?.darDriveFileId
            ? 'Update DAR on Google Drive?'
            : 'Upload DAR to Google Drive?'
        }
        description={`This saves "${fileName}" inside "${
          profile.darFolderName || 'DAR document'
        }".`}
        confirmLabel={activeEntry?.darDriveFileId ? 'Update File' : 'Upload File'}
        onCancel={() => setConfirmDriveOpen(false)}
        onConfirm={executeDriveSync}
      />
    </div>
  );
};
