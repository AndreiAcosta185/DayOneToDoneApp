import { motion } from 'framer-motion';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Download,
  Flag,
  Share2,
  Table2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SlantedHeader } from '../components/SlantedHeader';
import { SyncStatusText } from '../components/SyncStatusText';
import type {
  DailyEntry,
  DtrSyncRecord,
  ProfileSettings,
  TemplateRecord,
} from '../types/ojt';
import {
  generateDtrDocx,
  shareDocxFile,
  triggerBlobDownload,
} from '../utils/docxExport';
import {
  formatHoursPlain,
  formatMonthYear,
  formatTime12h,
  getCumulativeHoursThroughMonth,
  getDaysInMonth,
  getDtrFileName,
  getTodayLocalISO,
} from '../utils/ojtMath';

interface TimeLogScreenProps {
  profile: ProfileSettings;
  entries: DailyEntry[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  dtrTemplate?: TemplateRecord;
  dtrSyncRecord?: DtrSyncRecord;
  isOnline: boolean;
  isGoogleSignedIn: boolean;
  reduceMotion: boolean;
  onEditDate: (dateIso: string) => void;
  onSyncDtrToDrive: (monthKey: string) => Promise<void>;
  onGoToBag: () => void;
  onShowSnackbar: (message: string) => void;
}

function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function formatCompactTime(hhmm: string): string {
  const full = formatTime12h(hhmm);
  return full.replace(' am', 'a').replace(' pm', 'p');
}

export const TimeLogScreen: React.FC<TimeLogScreenProps> = ({
  profile,
  entries,
  selectedMonth,
  onSelectMonth,
  dtrTemplate,
  dtrSyncRecord,
  isOnline,
  isGoogleSignedIn,
  reduceMotion,
  onEditDate,
  onSyncDtrToDrive,
  onGoToBag,
  onShowSnackbar,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmDriveOpen, setConfirmDriveOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'export' | 'share' | 'drive' | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const todayIso = getTodayLocalISO();
  const daysCount = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);

  const firstDayWeekday = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).getDay();
  }, [selectedMonth]);

  const entryByDay = useMemo(() => {
    const map = new Map<number, DailyEntry>();
    for (const e of entries) {
      if (e.date.startsWith(`${selectedMonth}-`)) {
        const d = Number(e.date.slice(8, 10));
        if (!Number.isNaN(d)) map.set(d, e);
      }
    }
    return map;
  }, [entries, selectedMonth]);

  const holidaySet = useMemo(() => new Set(profile.holidays), [profile.holidays]);
  const workdaySet = useMemo(() => new Set(profile.workdays), [profile.workdays]);

  const monthlyHours = useMemo(() => {
    let sum = 0;
    for (const e of entryByDay.values()) {
      if (!e.isIncomplete && e.timeOut) sum += e.hoursRendered || 0;
    }
    return Math.round(sum * 100) / 100;
  }, [entryByDay]);

  const cumulativeHours = useMemo(
    () => getCumulativeHoursThroughMonth(entries, selectedMonth),
    [entries, selectedMonth]
  );

  const fileName = useMemo(
    () => getDtrFileName(profile.name, selectedMonth),
    [profile.name, selectedMonth]
  );

  const handleExport = async () => {
    setBusyAction('export');
    setSheetError(null);
    try {
      const result = await generateDtrDocx(
        selectedMonth,
        entries,
        profile,
        dtrTemplate?.data
      );
      triggerBlobDownload(result.blob, result.fileName);
      setExportOpen(false);
      onShowSnackbar(`Downloaded ${result.fileName}`);
    } catch (err) {
      setSheetError(
        err instanceof Error ? err.message : 'Failed to generate DTR.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    setBusyAction('share');
    setSheetError(null);
    try {
      const result = await generateDtrDocx(
        selectedMonth,
        entries,
        profile,
        dtrTemplate?.data
      );
      const outcome = await shareDocxFile(
        result.blob,
        result.fileName,
        `DTR - ${formatMonthYear(selectedMonth)}`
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
    setSheetError(null);
    if (!profile.dtrFolderId) {
      setSheetError('Pick your "Daily Time Record" folder in Bag first.');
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
    setBusyAction('drive');
    setSheetError(null);
    try {
      await onSyncDtrToDrive(selectedMonth);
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

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SlantedHeader title="Time Log (DTR)" tone="primary" />

        {/* Grid / Sheet-Table Toggle */}
        <div className="inline-flex p-1 rounded-full bg-white dark:bg-[#262C52] shadow-e1 border border-slate-200/70 dark:border-white/10">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`min-h-[40px] px-3.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
              viewMode === 'grid'
                ? 'bg-[#3D9BFF] text-white'
                : 'text-[#5A6080] dark:text-[#B5BAD6]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`min-h-[40px] px-3.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
              viewMode === 'table'
                ? 'bg-[#3D9BFF] text-white'
                : 'text-[#5A6080] dark:text-[#B5BAD6]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Sheet</span>
          </button>
        </div>
      </div>

      {/* Month Header with Arrows + Horizontal Swipe */}
      <motion.div
        drag={reduceMotion ? false : 'x'}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.2}
        onDragEnd={(_, info) => {
          if (info.offset.x > 60) {
            onSelectMonth(shiftYearMonth(selectedMonth, -1));
          } else if (info.offset.x < -60) {
            onSelectMonth(shiftYearMonth(selectedMonth, 1));
          }
        }}
        className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 p-3 flex items-center justify-between gap-2 border border-slate-200/70 dark:border-white/10"
      >
        <button
          type="button"
          onClick={() => onSelectMonth(shiftYearMonth(selectedMonth, -1))}
          aria-label="Previous month"
          className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center bg-[#EEF5FF] dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] active:scale-[0.94] transition-transform"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0">
          <div className="font-display text-xl font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
            {formatMonthYear(selectedMonth)}
          </div>
          <div className="text-[11px] font-bold text-[#5A6080] dark:text-[#B5BAD6]">
            Swipe or tap arrows · Tap any day to log
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectMonth(shiftYearMonth(selectedMonth, 1))}
          aria-label="Next month"
          className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center bg-[#EEF5FF] dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF] active:scale-[0.94] transition-transform"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </motion.div>

      {viewMode === 'grid' ? (
        <section className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 p-3 sm:p-4 border border-slate-200/70 dark:border-white/10">
          <div className="grid grid-cols-7 gap-1.5 mb-2 text-center text-[11px] font-extrabold text-[#5A6080] dark:text-[#B5BAD6]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDayWeekday }).map((_, i) => (
              <div key={`pad-${i}`} className="min-h-[76px]" />
            ))}

            {Array.from({ length: daysCount }, (_, i) => i + 1).map((day) => {
              const dateIso = `${selectedMonth}-${String(day).padStart(2, '0')}`;
              const [y, m, d] = dateIso.split('-').map(Number);
              const dow = new Date(y, m - 1, d).getDay();
              const entry = entryByDay.get(day);
              const isHoliday = holidaySet.has(dateIso);
              const isWeekend = !workdaySet.has(dow);
              const isToday = dateIso === todayIso;
              const isWorked = Boolean(entry && !entry.isIncomplete && entry.timeOut);
              const isIncomplete = Boolean(entry && (entry.isIncomplete || !entry.timeOut));

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => onEditDate(dateIso)}
                  className={`min-h-[76px] p-1.5 rounded-[12px] text-left flex flex-col justify-between transition-all active:scale-[0.96] ${
                    isWorked
                      ? 'bg-[#4CD07D]/18 dark:bg-[#6FE09A]/15 text-[#14183A] dark:text-[#F4F6FF]'
                      : isIncomplete
                        ? 'bg-[#FFD23F]/25 dark:bg-[#FFE07A]/15 text-[#14183A] dark:text-[#F4F6FF]'
                        : isHoliday
                          ? 'bg-[#FF5A5F]/14 text-[#14183A] dark:text-[#F4F6FF]'
                          : isWeekend
                            ? 'bg-slate-100/70 dark:bg-white/5 text-[#5A6080]/70 dark:text-[#B5BAD6]/60'
                            : 'bg-[#EEF5FF]/70 dark:bg-[#1E2446] text-[#14183A] dark:text-[#F4F6FF]'
                  } ${isToday ? 'ring-2 ring-[#3D9BFF]' : ''}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-extrabold tabular-nums">
                      {day}
                    </span>
                    {isHoliday && (
                      <Flag
                        className="w-3 h-3 text-[#FF5A5F] shrink-0"
                        aria-label="Holiday"
                      />
                    )}
                  </div>

                  {isWorked && entry && (
                    <div className="space-y-0.5 leading-none">
                      <div className="text-[10px] font-bold tabular-nums truncate text-[#5A6080] dark:text-[#B5BAD6]">
                        {formatCompactTime(entry.timeIn)}
                      </div>
                      <div className="text-[10px] font-bold tabular-nums truncate text-[#5A6080] dark:text-[#B5BAD6]">
                        {formatCompactTime(entry.timeOut)}
                      </div>
                      <div className="text-[11px] font-extrabold tabular-nums text-[#1B7A41] dark:text-[#6FE09A]">
                        {formatHoursPlain(entry.hoursRendered)}h
                      </div>
                    </div>
                  )}

                  {isIncomplete && entry && (
                    <div className="space-y-0.5 leading-none">
                      <div className="text-[10px] font-bold tabular-nums truncate">
                        {formatCompactTime(entry.timeIn)}
                      </div>
                      <div className="text-[10px] font-extrabold text-[#B57B00] dark:text-[#FFE07A]">
                        Open
                      </div>
                    </div>
                  )}

                  {!entry && isHoliday && (
                    <div className="text-[10px] font-bold text-[#FF5A5F] truncate">
                      Holiday
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="space-y-3">
          {/* Official DTR Sheet Header Card */}
          <section className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10">
            <div className="w-1.5 shrink-0 bg-[#3D9BFF]" />
            <div className="flex-1 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">NAME</div>
                <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                  {profile.name}
                </div>
              </div>
              <div>
                <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">SCHOOL</div>
                <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                  {profile.school}
                </div>
              </div>
              <div>
                <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">POSITION</div>
                <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                  {profile.position}
                </div>
              </div>
              <div>
                <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">OFFICE</div>
                <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                  {profile.office}
                </div>
              </div>
              <div>
                <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">MONTH</div>
                <div className="text-sm font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                  {formatMonthYear(selectedMonth)}
                </div>
              </div>
              <div>
                <div className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">TOTAL HOURS</div>
                <div className="text-base font-extrabold tabular-nums text-[#3D9BFF] dark:text-[#6BB4FF]">
                  {formatHoursPlain(cumulativeHours)}
                </div>
              </div>
            </div>
          </section>

          {/* Official 31-day Table */}
          <section className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden border border-slate-200/70 dark:border-white/10">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#EEF5FF] dark:bg-[#1E2446] text-xs font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                    <th className="py-3 px-3 text-center w-14">Day</th>
                    <th className="py-3 px-3 text-center">Time In</th>
                    <th className="py-3 px-3 text-center">Time Out</th>
                    <th className="py-3 px-3 text-center w-20">HRS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10 text-sm tabular-nums">
                  {Array.from({ length: daysCount }, (_, i) => i + 1).map((day) => {
                    const entry = entryByDay.get(day);
                    const dateIso = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                    const tIn = entry ? formatTime12h(entry.timeIn) : '';
                    const tOut =
                      entry && !entry.isIncomplete && entry.timeOut
                        ? formatTime12h(entry.timeOut)
                        : '';
                    const hrs =
                      entry && !entry.isIncomplete && entry.timeOut
                        ? formatHoursPlain(entry.hoursRendered)
                        : '';

                    return (
                      <tr
                        key={day}
                        onClick={() => onEditDate(dateIso)}
                        className="cursor-pointer hover:bg-[#EEF5FF]/70 dark:hover:bg-white/5 transition-colors"
                      >
                        <td className="py-2.5 px-3 text-center font-extrabold">
                          {day}
                        </td>
                        <td className="py-2.5 px-3 text-center">{tIn}</td>
                        <td className="py-2.5 px-3 text-center">{tOut}</td>
                        <td className="py-2.5 px-3 text-center font-extrabold text-[#3D9BFF] dark:text-[#6BB4FF]">
                          {hrs}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Footer Totals + Export DTR */}
      <section className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 p-4 space-y-3 border border-slate-200/70 dark:border-white/10">
        <div className="flex items-center justify-between text-sm">
          <div>
            <div className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
              This Month
            </div>
            <div className="font-display text-xl font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF]">
              {formatHoursPlain(monthlyHours)} hrs
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
              Cumulative Total
            </div>
            <div className="font-display text-xl font-extrabold tabular-nums text-[#3D9BFF] dark:text-[#6BB4FF]">
              {formatHoursPlain(cumulativeHours)} hrs
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSheetError(null);
            setExportOpen(true);
          }}
          className="w-full h-[56px] rounded-full bg-[#3D9BFF] hover:bg-[#2789f2] active:scale-[0.96] text-white font-display text-lg font-extrabold shadow-e1 flex items-center justify-center gap-2 transition-all"
        >
          <Download className="w-5 h-5" />
          <span>Export DTR</span>
        </button>
      </section>

      <BottomSheet
        open={exportOpen}
        title="Export DTR"
        onClose={() => setExportOpen(false)}
        reduceMotion={reduceMotion}
      >
        <div className="space-y-3">
          <div className="rounded-[12px] bg-[#EEF5FF] dark:bg-[#1E2446] p-3 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#14183A] dark:text-[#F4F6FF] truncate">
              {fileName}
            </span>
            <SyncStatusText status={dtrSyncRecord?.syncStatus ?? 'saved_phone'} />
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
                : dtrSyncRecord?.driveFileId
                  ? 'Update in Google Drive'
                  : 'Save to Google Drive'}
            </span>
          </button>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirmDriveOpen}
        title={
          dtrSyncRecord?.driveFileId
            ? 'Update monthly DTR on Drive?'
            : 'Upload monthly DTR to Drive?'
        }
        description={
          dtrSyncRecord?.driveFileId
            ? `This updates "${fileName}" inside "${
                profile.dtrFolderName || 'Daily Time Record'
              }" instead of making a duplicate.`
            : `This saves "${fileName}" inside "${
                profile.dtrFolderName || 'Daily Time Record'
              }".`
        }
        confirmLabel={dtrSyncRecord?.driveFileId ? 'Update File' : 'Upload File'}
        onCancel={() => setConfirmDriveOpen(false)}
        onConfirm={executeDriveSync}
      />
    </div>
  );
};
