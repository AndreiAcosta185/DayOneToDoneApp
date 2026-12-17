import { AnimatePresence, motion, Reorder, useDragControls } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  GripVertical,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SlantedHeader } from '../components/SlantedHeader';
import { TikoMascot, type TikoMood } from '../components/TikoMascot';
import type {
  ActivityRow,
  DailyEntry,
  ProfileSettings,
  SyncStatus,
  TaskStatus,
} from '../types/ojt';
import {
  calculateHoursRendered,
  formatDateMMDDYYYY,
  formatElapsedSince,
  formatHoursPlain,
  formatReadableDate,
  formatShortMonthDay,
  formatTime12h,
  getCurrentTimeHHmm,
  getFirstPastIncompleteEntry,
  getTodayLocalISO,
  parseTimeToMinutes,
  triggerHaptic,
} from '../utils/ojtMath';

interface TodayScreenProps {
  profile: ProfileSettings;
  entries: DailyEntry[];
  selectedDate: string;
  reduceMotion: boolean;
  onSelectDate: (date: string) => void;
  onSaveEntry: (entry: DailyEntry) => Promise<void>;
  onShowSnackbar: (
    message: string,
    actionLabel?: string,
    onAction?: () => void
  ) => void;
}

function makeDefaultRow(): ActivityRow {
  return {
    id: crypto.randomUUID(),
    project: 'N/a',
    task: 'N/a',
    status: 'Completed',
    remarks: '',
  };
}

interface ActivityRowCardProps {
  row: ActivityRow;
  index: number;
  canDelete: boolean;
  reduceMotion: boolean;
  onChange: (
    id: string,
    field: keyof Omit<ActivityRow, 'id'>,
    value: string
  ) => void;
  onRemove: (id: string) => void;
}

const ActivityRowCard: React.FC<ActivityRowCardProps> = ({
  row,
  index,
  canDelete,
  reduceMotion,
  onChange,
  onRemove,
}) => {
  const dragControls = useDragControls();
  const isCompleted = row.status === 'Completed';

  return (
    <Reorder.Item
      value={row}
      dragListener={false}
      dragControls={dragControls}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 32 }}
      animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
      exit={
        reduceMotion
          ? { opacity: 0 }
          : { opacity: 0, scale: 0.94, transition: { duration: 0.18 } }
      }
      transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
      className="relative"
    >
      <motion.div
        drag={reduceMotion || !canDelete ? false : 'x'}
        dragConstraints={{ left: -110, right: 0 }}
        dragElastic={0.15}
        onDragEnd={(_, info) => {
          if (canDelete && info.offset.x < -85) {
            onRemove(row.id);
          }
        }}
        className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10"
      >
        {/* 6px colored left status stripe */}
        <div
          className={`w-1.5 shrink-0 ${
            isCompleted ? 'bg-[#4CD07D]' : 'bg-[#3D9BFF]'
          }`}
        />

        <div className="flex-1 p-4 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                aria-label={`Drag to reorder task ${index + 1}`}
                onPointerDown={(e) => dragControls.start(e)}
                className="min-h-[48px] min-w-[44px] -ml-2 rounded-xl flex items-center justify-center text-[#5A6080] dark:text-[#B5BAD6] hover:bg-slate-100 dark:hover:bg-white/10 touch-none cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="w-5 h-5" />
              </button>
              <span className="font-display text-sm font-extrabold text-[#5A6080] dark:text-[#B5BAD6]">
                Task #{index + 1}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Tappable Status chip */}
              <button
                type="button"
                onClick={() =>
                  onChange(
                    row.id,
                    'status',
                    (isCompleted ? 'Ongoing' : 'Completed') as TaskStatus
                  )
                }
                className={`min-h-[44px] px-3.5 rounded-[12px] text-xs font-extrabold flex items-center gap-1.5 active:scale-[0.96] transition-all ${
                  isCompleted
                    ? 'bg-[#4CD07D]/20 text-[#1B7A41] dark:text-[#6FE09A]'
                    : 'bg-[#3D9BFF]/20 text-[#1662B8] dark:text-[#6BB4FF]'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{row.status}</span>
              </button>

              <button
                type="button"
                onClick={() => onRemove(row.id)}
                aria-label={`Delete task ${index + 1}`}
                className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[#FF5A5F] hover:bg-[#FF5A5F]/10 active:scale-[0.96] transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              Project
            </label>
            <input
              type="text"
              value={row.project}
              onChange={(e) => onChange(row.id, 'project', e.target.value)}
              placeholder="N/a"
              className="w-full min-h-[48px] px-3.5 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-base text-[#14183A] dark:text-[#F4F6FF] focus:outline-none focus:ring-2 focus:ring-[#3D9BFF]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              Task Description
            </label>
            <textarea
              rows={2}
              value={row.task}
              onChange={(e) => onChange(row.id, 'task', e.target.value)}
              placeholder="N/a"
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-base text-[#14183A] dark:text-[#F4F6FF] focus:outline-none focus:ring-2 focus:ring-[#3D9BFF]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1">
              Remarks / Blockers
            </label>
            <input
              type="text"
              value={row.remarks}
              onChange={(e) => onChange(row.id, 'remarks', e.target.value)}
              placeholder="Optional notes or blockers"
              className="w-full min-h-[48px] px-3.5 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/60 dark:bg-[#1E2446] text-sm text-[#14183A] dark:text-[#F4F6FF] focus:outline-none focus:ring-2 focus:ring-[#3D9BFF]"
            />
          </div>
        </div>
      </motion.div>
    </Reorder.Item>
  );
};

export const TodayScreen: React.FC<TodayScreenProps> = ({
  profile,
  entries,
  selectedDate,
  reduceMotion,
  onSelectDate,
  onSaveEntry,
  onShowSnackbar,
}) => {
  const todayIso = getTodayLocalISO();
  const existingEntry = useMemo(
    () => entries.find((e) => e.date === selectedDate),
    [entries, selectedDate]
  );
  const pastIncomplete = useMemo(
    () => getFirstPastIncompleteEntry(entries, todayIso),
    [entries, todayIso]
  );

  const [timeIn, setTimeIn] = useState(profile.defaultTimeIn);
  const [timeOut, setTimeOut] = useState(profile.defaultTimeOut);
  const [isIncomplete, setIsIncomplete] = useState(false);
  const [rows, setRows] = useState<ActivityRow[]>([makeDefaultRow()]);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [tikoMood, setTikoMood] = useState<TikoMood>('idle');
  const [tikoMessage, setTikoMessage] = useState<string>('');
  const [clockRippleKey, setClockRippleKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<string | null>(null);
  const [displayHours, setDisplayHours] = useState(0);
  const [nowClock, setNowClock] = useState(() => new Date());

  const undoBufferRef = useRef<{ row: ActivityRow; index: number } | null>(null);

  // Tick every second when clocked in today so elapsed timer is live
  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setTimeError(null);
    if (existingEntry) {
      setTimeIn(existingEntry.timeIn || profile.defaultTimeIn);
      setTimeOut(existingEntry.timeOut || '');
      setIsIncomplete(Boolean(existingEntry.isIncomplete));
      setRows(
        existingEntry.rows.length > 0
          ? existingEntry.rows.map((r) => ({ ...r }))
          : [makeDefaultRow()]
      );
      if (existingEntry.isIncomplete) {
        setTikoMood('idle');
        setTikoMessage(
          `Clocked in at ${formatTime12h(existingEntry.timeIn)}. Tap Clock Out when you wrap up!`
        );
      } else {
        setTikoMood('idle');
        setTikoMessage(
          `Logged ${formatHoursPlain(existingEntry.hoursRendered)} hours for ${formatShortMonthDay(
            existingEntry.date
          )}.`
        );
      }
    } else {
      setTimeIn(profile.defaultTimeIn);
      setTimeOut(profile.defaultTimeOut);
      setIsIncomplete(false);
      setRows([makeDefaultRow()]);
      setTikoMood(selectedDate === todayIso ? 'idle' : 'sleepy');
      setTikoMessage(
        selectedDate === todayIso
          ? 'Ready to start your shift? Tap Clock In below!'
          : `No entry logged yet for ${formatShortMonthDay(selectedDate)}.`
      );
    }
  }, [
    selectedDate,
    existingEntry,
    todayIso,
    profile.defaultTimeIn,
    profile.defaultTimeOut,
  ]);

  const liveHours = useMemo(() => {
    if (isIncomplete) return 0;
    return calculateHoursRendered(
      timeIn,
      timeOut,
      profile.lunchStart,
      profile.lunchEnd,
      profile.lunchHours
    );
  }, [
    isIncomplete,
    timeIn,
    timeOut,
    profile.lunchStart,
    profile.lunchEnd,
    profile.lunchHours,
  ]);

  // Smooth count-up animation for hours readout
  useEffect(() => {
    if (reduceMotion) {
      setDisplayHours(liveHours);
      return;
    }
    const startVal = displayHours;
    const endVal = liveHours;
    if (startVal === endVal) return;

    const startTime = performance.now();
    const duration = 360;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (endVal - startVal) * eased;
      setDisplayHours(Math.round(current * 100) / 100);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplayHours(endVal);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [liveHours, reduceMotion]);

  const validateTimes = (
    nextIn: string,
    nextOut: string,
    incomplete: boolean
  ): string | null => {
    const inMin = parseTimeToMinutes(nextIn);
    if (inMin === null) {
      return 'Time in is missing. Pick a valid time and try again.';
    }
    if (incomplete) return null;
    const outMin = parseTimeToMinutes(nextOut);
    if (outMin === null) {
      return 'Time out is missing. Enter a time out or mark this entry Incomplete.';
    }
    if (outMin <= inMin) {
      return 'Time out is before time in. Check the time and try again.';
    }
    return null;
  };

  const buildNormalizedRows = (sourceRows: ActivityRow[]): ActivityRow[] =>
    sourceRows.map((r) => ({
      id: r.id,
      project: r.project.trim() || 'N/a',
      task: r.task.trim() || 'N/a',
      status: r.status,
      remarks: r.remarks.trim(),
    }));

  const persistEntry = async (
    nextIn: string,
    nextOut: string,
    nextIncomplete: boolean,
    nextRows: ActivityRow[]
  ) => {
    const hrs = nextIncomplete
      ? 0
      : calculateHoursRendered(
          nextIn,
          nextOut,
          profile.lunchStart,
          profile.lunchEnd,
          profile.lunchHours
        );
    const nextStatus: SyncStatus =
      existingEntry?.syncStatus === 'waiting_sync'
        ? 'waiting_sync'
        : 'saved_phone';

    const entry: DailyEntry = {
      date: selectedDate,
      timeIn: nextIn,
      timeOut: nextIncomplete ? '' : nextOut,
      isIncomplete: nextIncomplete,
      hoursRendered: hrs,
      rows: buildNormalizedRows(nextRows),
      updatedAt: Date.now(),
      syncStatus: nextStatus,
      darDriveFileId: existingEntry?.darDriveFileId,
      darSyncedAt: existingEntry?.darSyncedAt,
    };

    await onSaveEntry(entry);
    return entry;
  };

  // 1-Tap Circular Clock In / Clock Out
  const isClockedInState = Boolean(
    existingEntry && (existingEntry.isIncomplete || !existingEntry.timeOut)
  );
  const isCompletedState = Boolean(
    existingEntry && !existingEntry.isIncomplete && existingEntry.timeOut
  );

  const handleClockTap = async () => {
    const currentHHmm = getCurrentTimeHHmm(new Date());
    setClockRippleKey((k) => k + 1);
    triggerHaptic(10);
    setTimeError(null);

    if (!existingEntry) {
      // Clock In: stamp current time and auto-save incomplete entry
      setTimeIn(currentHHmm);
      setTimeOut('');
      setIsIncomplete(true);
      setIsSaving(true);
      try {
        await persistEntry(currentHHmm, '', true, rows);
        setTikoMood('happy');
        setTikoMessage(
          `Clocked in at ${formatTime12h(currentHHmm)}. Have a great day!`
        );
        onShowSnackbar(`Clocked in at ${formatTime12h(currentHHmm)}.`);
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (isClockedInState) {
      // Clock Out: stamp current time, validate against timeIn, auto-save
      const err = validateTimes(timeIn, currentHHmm, false);
      if (err) {
        setTimeOut(currentHHmm);
        setIsIncomplete(false);
        setTimeError(err);
        setTikoMood('worried');
        setTikoMessage(err);
        return;
      }

      setTimeOut(currentHHmm);
      setIsIncomplete(false);
      setIsSaving(true);
      try {
        const saved = await persistEntry(timeIn, currentHHmm, false, rows);
        setTikoMood('happy');
        const hrsText = formatHoursPlain(saved.hoursRendered);
        setTikoMessage(`Saved. ${hrsText} hours added.`);
        if (!reduceMotion && saved.hoursRendered > 0) {
          setXpBurst(`+${hrsText} XP`);
          window.setTimeout(() => setXpBurst(null), 1300);
        }
        onShowSnackbar(`Clocked out! Saved ${hrsText} hours.`);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleTimeInChange = (val: string) => {
    setTimeIn(val);
    const err = validateTimes(val, timeOut, isIncomplete);
    setTimeError(err);
    if (err) setTikoMood('worried');
  };

  const handleTimeOutChange = (val: string) => {
    setTimeOut(val);
    const err = validateTimes(timeIn, val, isIncomplete);
    setTimeError(err);
    if (err) setTikoMood('worried');
  };

  const handleToggleIncomplete = () => {
    const next = !isIncomplete;
    setIsIncomplete(next);
    if (!next && !timeOut) {
      setTimeOut(profile.defaultTimeOut);
      setTimeError(validateTimes(timeIn, profile.defaultTimeOut, false));
    } else {
      setTimeError(validateTimes(timeIn, timeOut, next));
    }
  };

  const handleRowChange = (
    id: string,
    field: keyof Omit<ActivityRow, 'id'>,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, makeDefaultRow()]);
  };

  const handleRemoveRow = (id: string) => {
    if (rows.length <= 1) {
      onShowSnackbar('At least one activity row is required.');
      return;
    }
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1) return;
    const removed = rows[idx];
    undoBufferRef.current = { row: removed, index: idx };
    setRows((prev) => prev.filter((r) => r.id !== id));

    onShowSnackbar('Activity row removed.', 'Undo', () => {
      const buf = undoBufferRef.current;
      if (!buf) return;
      setRows((prev) => {
        if (prev.some((r) => r.id === buf.row.id)) return prev;
        const copy = [...prev];
        copy.splice(Math.min(buf.index, copy.length), 0, buf.row);
        return copy;
      });
      undoBufferRef.current = null;
    });
  };

  const handleCopyOngoing = () => {
    const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
    const prior =
      sorted.find(
        (e) =>
          e.date < selectedDate && e.rows.some((r) => r.status === 'Ongoing')
      ) ??
      sorted.find(
        (e) =>
          e.date !== selectedDate && e.rows.some((r) => r.status === 'Ongoing')
      );

    if (!prior) {
      onShowSnackbar('No ongoing tasks found in previous entries.');
      return;
    }

    const copied = prior.rows
      .filter((r) => r.status === 'Ongoing')
      .map((r) => ({ ...r, id: crypto.randomUUID() }));

    const isBlankDefault =
      rows.length === 1 &&
      (rows[0].project.trim() === '' || rows[0].project === 'N/a') &&
      (rows[0].task.trim() === '' || rows[0].task === 'N/a') &&
      rows[0].remarks.trim() === '';

    setRows((prev) => (isBlankDefault ? copied : [...prev, ...copied]));
    onShowSnackbar(
      `Copied ${copied.length} ongoing ${
        copied.length === 1 ? 'task' : 'tasks'
      } from ${formatDateMMDDYYYY(prior.date)}.`
    );
  };

  const handleSaveDay = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateTimes(timeIn, timeOut, isIncomplete);
    if (err) {
      setTimeError(err);
      setTikoMood('worried');
      setTikoMessage(err);
      return;
    }

    setIsSaving(true);
    setTimeError(null);
    triggerHaptic(10);
    try {
      const saved = await persistEntry(timeIn, timeOut, isIncomplete, rows);
      setTikoMood('happy');
      if (saved.isIncomplete) {
        setTikoMessage(
          `Saved incomplete entry at ${formatTime12h(saved.timeIn)}.`
        );
        onShowSnackbar('Saved as incomplete on phone.');
      } else {
        const hrsText = formatHoursPlain(saved.hoursRendered);
        setTikoMessage(`Saved. ${hrsText} hours added.`);
        if (!reduceMotion && saved.hoursRendered > 0) {
          setXpBurst(`+${hrsText} XP`);
          window.setTimeout(() => setXpBurst(null), 1300);
        }
        onShowSnackbar(`Saved. ${hrsText} hours added.`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const currentClock12h = formatTime12h(getCurrentTimeHHmm(nowClock));
  const stripeColor = isIncomplete
    ? 'bg-[#FFD23F]'
    : existingEntry
      ? 'bg-[#4CD07D]'
      : 'bg-[#3D9BFF]';

  return (
    <form onSubmit={handleSaveDay} className="space-y-4 pb-36 lg:pb-12">
      {/* Past day missing time out warning banner */}
      {pastIncomplete && pastIncomplete.date !== selectedDate && (
        <div className="rounded-[20px] bg-[#FFD23F]/25 dark:bg-[#FFE07A]/15 border-2 border-[#FFD23F] p-3.5 flex items-center justify-between gap-3 shadow-e1">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-[#B57B00] dark:text-[#FFE07A] shrink-0" />
            <span className="text-sm font-bold text-[#14183A] dark:text-[#F4F6FF]">
              {formatShortMonthDay(pastIncomplete.date)} is missing a time out
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectDate(pastIncomplete.date)}
            className="min-h-[44px] px-4 rounded-full bg-[#14183A] dark:bg-[#FFE07A] text-white dark:text-[#14183A] text-xs font-extrabold shrink-0 active:scale-[0.96] transition-transform"
          >
            Fix now
          </button>
        </div>
      )}

      {/* Greeting Header with Tiko & Date Picker */}
      <section className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-200/70 dark:border-white/10">
        <div className="flex items-center gap-3.5 min-w-0">
          <TikoMascot
            mood={tikoMood}
            size={84}
            reduceMotion={reduceMotion}
          />
          <div className="min-w-0">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#3D9BFF] dark:text-[#6BB4FF]">
              {formatReadableDate(selectedDate)}
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-extrabold leading-tight text-[#14183A] dark:text-[#F4F6FF]">
              Hi, {profile.name.split(' ')[0]}!
            </h1>
            <p
              aria-live="polite"
              className="mt-0.5 text-sm font-semibold text-[#5A6080] dark:text-[#B5BAD6]"
            >
              {tikoMessage}
            </p>
          </div>
        </div>

        <div className="sm:w-48 shrink-0">
          <label
            htmlFor="today-date-picker"
            className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1"
          >
            Log Date
          </label>
          <input
            id="today-date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
            className="w-full min-h-[48px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/70 dark:bg-[#1E2446] text-sm font-bold tabular-nums text-[#14183A] dark:text-[#F4F6FF] focus:outline-none focus:ring-2 focus:ring-[#3D9BFF]"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: 160px Clock Button + Hours Card */}
        <div className="lg:col-span-5 space-y-4">
          {/* 160px Circular Clock Button in Thumb Zone */}
          {!isCompletedState && (
            <div className="flex flex-col items-center justify-center py-2 relative">
              <AnimatePresence>
                {xpBurst && (
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.85 }}
                    animate={{ opacity: 1, y: -32, scale: 1.05 }}
                    exit={{ opacity: 0, y: -56 }}
                    transition={{ duration: 0.9, ease: [0.2, 0, 0, 1] }}
                    className="pointer-events-none absolute -top-2 z-20 px-4 py-1.5 rounded-full bg-[#FF8A3D] text-white font-display text-base font-extrabold shadow-e2 border-2 border-white"
                  >
                    {xpBurst}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="relative flex items-center justify-center">
                {!reduceMotion && clockRippleKey > 0 && (
                  <motion.span
                    key={clockRippleKey}
                    initial={{ scale: 0.95, opacity: 0.65 }}
                    animate={{ scale: 1.38, opacity: 0 }}
                    transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
                    className={`pointer-events-none absolute w-[160px] h-[160px] rounded-full border-4 ${
                      isClockedInState
                        ? 'border-[#FF8A3D]'
                        : 'border-[#3D9BFF]'
                    }`}
                  />
                )}

                <motion.button
                  type="button"
                  onClick={handleClockTap}
                  disabled={isSaving}
                  whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  className={`relative w-[160px] h-[160px] rounded-full border-4 border-white shadow-e2 flex flex-col items-center justify-center text-white transition-colors disabled:opacity-40 ${
                    isClockedInState
                      ? 'bg-gradient-to-b from-[#FF9E5E] to-[#FF8A3D] hover:brightness-95'
                      : 'bg-gradient-to-b from-[#5CB0FF] to-[#3D9BFF] hover:brightness-95'
                  }`}
                >
                  <span className="font-display text-2xl font-extrabold leading-none">
                    {isClockedInState ? 'Clock Out' : 'Clock In'}
                  </span>
                  <span className="mt-2 text-sm font-extrabold tabular-nums opacity-95">
                    {isClockedInState
                      ? formatElapsedSince(timeIn, nowClock)
                      : currentClock12h}
                  </span>
                  {isClockedInState && (
                    <span className="mt-0.5 text-[11px] font-bold opacity-85">
                      In at {formatTime12h(timeIn)}
                    </span>
                  )}
                </motion.button>
              </div>
            </div>
          )}

          {/* Today's Hours Card */}
          <section className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10">
            <div className={`w-1.5 shrink-0 ${stripeColor}`} />
            <div className="flex-1 p-4 space-y-4 min-w-0">
              <div className="flex items-center justify-between gap-3">
                <SlantedHeader
                  title="Time & Hours"
                  tone={isIncomplete ? 'warning' : isCompletedState ? 'success' : 'primary'}
                />
                <div
                  aria-live="polite"
                  className="px-3.5 py-1.5 rounded-[12px] bg-[#EEF5FF] dark:bg-[#1E2446] text-right"
                >
                  <div className="text-[11px] font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                    Rendered
                  </div>
                  <div className="font-display text-2xl font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF] leading-tight">
                    {isIncomplete
                      ? 'Pending'
                      : `${formatHoursPlain(displayHours)} hrs`}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="time-in-picker"
                    className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1"
                  >
                    Time In
                  </label>
                  <input
                    id="time-in-picker"
                    type="time"
                    value={timeIn}
                    onChange={(e) => handleTimeInChange(e.target.value)}
                    className="w-full h-[56px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/70 dark:bg-[#1E2446] text-base font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF] focus:outline-none focus:ring-2 focus:ring-[#3D9BFF]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="time-out-picker"
                    className="block text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-1"
                  >
                    Time Out
                  </label>
                  <input
                    id="time-out-picker"
                    type="time"
                    value={isIncomplete ? '' : timeOut}
                    disabled={isIncomplete}
                    onChange={(e) => handleTimeOutChange(e.target.value)}
                    className="w-full h-[56px] px-3 rounded-[12px] border border-slate-200 dark:border-white/15 bg-[#EEF5FF]/70 dark:bg-[#1E2446] text-base font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF] focus:outline-none focus:ring-2 focus:ring-[#3D9BFF] disabled:opacity-45"
                  />
                </div>
              </div>

              {timeError && (
                <div
                  role="alert"
                  className="rounded-[12px] bg-[#FF5A5F]/15 border border-[#FF5A5F] px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold text-[#B82025] dark:text-[#FF8084]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{timeError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleToggleIncomplete}
                aria-pressed={isIncomplete}
                className={`w-full min-h-[48px] px-3.5 rounded-[12px] border-2 text-xs font-bold flex items-center justify-between transition-colors ${
                  isIncomplete
                    ? 'border-[#FFD23F] bg-[#FFD23F]/20 text-[#14183A] dark:text-[#FFE07A]'
                    : 'border-slate-200 dark:border-white/10 bg-[#EEF5FF]/50 dark:bg-[#1E2446]/60 text-[#5A6080] dark:text-[#B5BAD6]'
                }`}
              >
                <span>Save as Incomplete (Time In only)</span>
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center ${
                    isIncomplete
                      ? 'bg-[#FFD23F] text-[#14183A]'
                      : 'border-2 border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {isIncomplete && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Activity Rows */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SlantedHeader title={`Field Tasks (${rows.length})`} tone="accent" />
            <button
              type="button"
              onClick={handleCopyOngoing}
              className="min-h-[48px] px-4 rounded-full bg-white dark:bg-[#262C52] border border-slate-200 dark:border-white/15 shadow-e1 text-xs font-extrabold text-[#3D9BFF] dark:text-[#6BB4FF] hover:brightness-95 active:scale-[0.96] flex items-center gap-1.5 transition-all"
            >
              <Copy className="w-4 h-4 shrink-0" />
              <span>Copy ongoing tasks from last entry</span>
            </button>
          </div>

          <Reorder.Group
            axis="y"
            values={rows}
            onReorder={setRows}
            className="space-y-3"
          >
            <AnimatePresence initial={false}>
              {rows.map((row, idx) => (
                <ActivityRowCard
                  key={row.id}
                  row={row}
                  index={idx}
                  canDelete={rows.length > 1}
                  reduceMotion={reduceMotion}
                  onChange={handleRowChange}
                  onRemove={handleRemoveRow}
                />
              ))}
            </AnimatePresence>
          </Reorder.Group>

          <button
            type="button"
            onClick={handleAddRow}
            className="w-full min-h-[52px] rounded-[20px] border-2 border-dashed border-[#3D9BFF]/50 bg-white/60 dark:bg-[#262C52]/60 text-sm font-extrabold text-[#3D9BFF] dark:text-[#6BB4FF] hover:bg-white dark:hover:bg-[#262C52] active:scale-[0.98] flex items-center justify-center gap-2 transition-all"
          >
            <Plus className="w-5 h-5" />
            <span>Add Activity Row</span>
          </button>
        </div>
      </div>

      {/* Sticky 64px Save Day CTA */}
      <div className="fixed bottom-[74px] left-0 right-0 z-30 px-4 pointer-events-none lg:static lg:p-0">
        <div className="max-w-5xl mx-auto pointer-events-auto">
          <button
            type="submit"
            disabled={isSaving}
            className="w-full h-[64px] rounded-full bg-[#4CD07D] hover:bg-[#3dc26e] active:scale-[0.96] active:brightness-90 text-[#14183A] font-display text-[18px] font-extrabold shadow-e2 border-2 border-white flex items-center justify-center gap-2 transition-all disabled:opacity-40"
          >
            {isSaving ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <>
                <Check className="w-5 h-5 stroke-[3]" />
                <span>Save day</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};
