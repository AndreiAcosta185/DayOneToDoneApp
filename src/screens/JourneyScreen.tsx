import { motion } from 'framer-motion';
import { Calendar, Edit3, Flame, RefreshCw, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { HexBadge } from '../components/HexBadge';
import { SlantedHeader } from '../components/SlantedHeader';
import { SyncStatusText } from '../components/SyncStatusText';
import { TikoMascot } from '../components/TikoMascot';
import type { DailyEntry, ProfileSettings } from '../types/ojt';
import {
  formatHoursPlain,
  formatReadableDate,
  formatShortMonthDay,
  formatTime12h,
  getEstimatedCompletion,
  getWeeklyMonToFriHours,
  getWorkdayStreak,
  MILESTONE_HOURS,
} from '../utils/ojtMath';

interface JourneyScreenProps {
  profile: ProfileSettings;
  entries: DailyEntry[];
  pendingQueueCount: number;
  isOnline: boolean;
  reduceMotion: boolean;
  onSyncNow: () => Promise<void>;
  onEditEntry: (date: string) => void;
  onDeleteEntry: (date: string) => Promise<void>;
  onGoToToday: () => void;
}

const WeeklyHexRadar: React.FC<{
  points: Array<{ dayLabel: string; hours: number }>;
  targetHours: number;
}> = ({ points, targetHours }) => {
  const maxVal = Math.max(targetHours || 9, ...points.map((p) => p.hours), 9);
  const cx = 110;
  const cy = 105;
  const radius = 64;

  const angleFor = (i: number) => ((Math.PI * 2) / 5) * i - Math.PI / 2;

  const polygonPoints = (scale: number) =>
    points
      .map((_, i) => {
        const a = angleFor(i);
        return `${cx + Math.cos(a) * radius * scale},${
          cy + Math.sin(a) * radius * scale
        }`;
      })
      .join(' ');

  const dataPolygon = points
    .map((p, i) => {
      const ratio = Math.min(1, p.hours / maxVal);
      const a = angleFor(i);
      const r = Math.max(0.08, ratio) * radius;
      return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <svg
        viewBox="0 0 220 205"
        className="w-52 h-48 shrink-0"
        role="img"
        aria-label="Weekly Monday to Friday hours radar chart"
      >
        {[0.33, 0.66, 1].map((lvl) => (
          <polygon
            key={lvl}
            points={polygonPoints(lvl)}
            fill="none"
            stroke="currentColor"
            className="text-slate-200 dark:text-white/15"
            strokeWidth="1.5"
          />
        ))}
        {points.map((_, i) => {
          const a = angleFor(i);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={cx + Math.cos(a) * radius}
              y2={cy + Math.sin(a) * radius}
              stroke="currentColor"
              className="text-slate-200 dark:text-white/15"
              strokeWidth="1.2"
            />
          );
        })}

        <polygon
          points={dataPolygon}
          fill="#3D9BFF"
          fillOpacity="0.28"
          stroke="#3D9BFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {points.map((p, i) => {
          const a = angleFor(i);
          const lx = cx + Math.cos(a) * (radius + 20);
          const ly = cy + Math.sin(a) * (radius + 20);
          const ratio = Math.min(1, p.hours / maxVal);
          const px = cx + Math.cos(a) * Math.max(0.08, ratio) * radius;
          const py = cy + Math.sin(a) * Math.max(0.08, ratio) * radius;
          return (
            <g key={p.dayLabel}>
              <circle cx={px} cy={py} r="4" fill="#FF8A3D" stroke="#FFFFFF" strokeWidth="1.5" />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[#14183A] dark:fill-[#F4F6FF] text-[11px] font-extrabold"
              >
                {p.dayLabel}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="w-full grid grid-cols-5 sm:grid-cols-1 gap-2">
        {points.map((p) => (
          <div
            key={p.dayLabel}
            className="flex flex-col sm:flex-row sm:items-center justify-between rounded-[12px] bg-[#EEF5FF] dark:bg-[#1E2446] px-2.5 py-1.5 text-xs"
          >
            <span className="font-bold text-[#5A6080] dark:text-[#B5BAD6]">
              {p.dayLabel}
            </span>
            <span className="font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF]">
              {formatHoursPlain(p.hours)}h
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const JourneyScreen: React.FC<JourneyScreenProps> = ({
  profile,
  entries,
  pendingQueueCount,
  isOnline,
  reduceMotion,
  onSyncNow,
  onEditEntry,
  onDeleteEntry,
  onGoToToday,
}) => {
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const stats = useMemo(
    () => getEstimatedCompletion(entries, profile),
    [entries, profile]
  );
  const weeklyPoints = useMemo(
    () => getWeeklyMonToFriHours(entries),
    [entries]
  );
  const streak = useMemo(
    () => getWorkdayStreak(entries, profile),
    [entries, profile]
  );

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setIsSyncing(false);
    }
  };

  if (entries.length === 0) {
    return (
      <div className="pb-24 space-y-5">
        <SlantedHeader title="Your Journey" tone="primary" />
        <div className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 p-8 text-center space-y-4 border border-slate-200/70 dark:border-white/10">
          <div className="flex justify-center">
            <TikoMascot mood="sleepy" size={96} reduceMotion={reduceMotion} />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
              No hours yet. Clock in to start your journey.
            </h2>
            <p className="text-sm text-[#5A6080] dark:text-[#B5BAD6]">
              Your XP bar, milestone badges, and end-date forecast appear once
              you log your first shift.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToToday}
            className="min-h-[56px] px-7 rounded-full bg-[#3D9BFF] hover:bg-[#2789f2] active:scale-[0.96] text-white font-display text-base font-extrabold shadow-e1 transition-all"
          >
            Go to Today
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-center justify-between gap-3">
        <SlantedHeader title="Your Journey" tone="primary" />
        <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FF8A3D]/20 text-[#C8530A] dark:text-[#FF8A3D] text-xs font-extrabold">
          <Flame className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">{streak} day streak</span>
        </div>
      </div>

      {pendingQueueCount > 0 && (
        <div className="rounded-[20px] bg-[#FFD23F]/25 dark:bg-[#FFE07A]/15 border-2 border-[#FFD23F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-bold text-[#14183A] dark:text-[#F4F6FF]">
            {pendingQueueCount}{' '}
            {pendingQueueCount === 1 ? 'document' : 'documents'} waiting to sync
            to Drive.
          </div>
          {isOnline && (
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              className="min-h-[44px] px-4 rounded-full bg-[#14183A] dark:bg-[#FFE07A] text-white dark:text-[#14183A] text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>{isSyncing ? 'Syncing...' : 'Sync now'}</span>
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* XP Card + Tiko Path */}
        <section className="lg:col-span-7 rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10">
          <div className="w-1.5 shrink-0 bg-[#FF8A3D]" />
          <div className="flex-1 p-4 space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#5A6080] dark:text-[#B5BAD6]">
                  Total Experience
                </div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="font-display text-[40px] leading-[44px] font-extrabold tabular-nums text-[#14183A] dark:text-[#F4F6FF]">
                    {formatHoursPlain(stats.totalRendered)}
                  </span>
                  <span className="font-display text-lg font-bold tabular-nums text-[#5A6080] dark:text-[#B5BAD6]">
                    / {profile.requiredHours} hrs
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6]">
                  Remaining
                </div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#3D9BFF] dark:text-[#6BB4FF]">
                  {formatHoursPlain(stats.remainingHours)} hrs
                </div>
              </div>
            </div>

            {/* 12px Stat Bar */}
            <div>
              <div className="h-3 w-full rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] overflow-hidden">
                <motion.div
                  initial={reduceMotion ? false : { width: 0 }}
                  animate={{ width: `${stats.progressPercent}%` }}
                  transition={{
                    duration: reduceMotion ? 0.15 : 0.65,
                    ease: [0.2, 0, 0, 1],
                  }}
                  className="h-full rounded-full bg-gradient-to-r from-[#3D9BFF] via-[#4CD07D] to-[#FF8A3D]"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs font-bold tabular-nums text-[#5A6080] dark:text-[#B5BAD6]">
                <span>{stats.progressPercent}% complete</span>
                <span>{entries.filter((e) => !e.isIncomplete).length} days logged</span>
              </div>
            </div>

            {/* Tiko Path Visualization */}
            <div className="pt-2">
              <div className="text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] mb-2">
                Route to {profile.requiredHours}h
              </div>
              <div className="relative h-12 flex items-center">
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/15" />
                <div
                  className="absolute left-0 h-2 rounded-full bg-[#4CD07D]"
                  style={{ width: `${stats.progressPercent}%` }}
                />
                {MILESTONE_HOURS.map((m) => {
                  const pct = Math.min(100, (m / (profile.requiredHours || 600)) * 100);
                  const reached = stats.totalRendered >= m;
                  return (
                    <div
                      key={m}
                      className={`absolute -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white ${
                        reached ? 'bg-[#FFD23F]' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                      style={{ left: `${pct}%` }}
                      title={`${m} hrs`}
                    />
                  );
                })}
                <motion.div
                  initial={reduceMotion ? false : { left: '0%' }}
                  animate={{ left: `${Math.min(96, Math.max(4, stats.progressPercent))}%` }}
                  transition={{ duration: reduceMotion ? 0.15 : 0.7, ease: [0.2, 0, 0, 1] }}
                  className="absolute -translate-x-1/2 -top-2"
                >
                  <TikoMascot
                    mood={stats.remainingHours <= 0 ? 'cheering' : 'idle'}
                    size={42}
                    reduceMotion={reduceMotion}
                  />
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* Estimated End Date Card */}
        <section className="lg:col-span-5 rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10">
          <div className="w-1.5 shrink-0 bg-[#3D9BFF]" />
          <div className="flex-1 p-4 flex flex-col justify-between space-y-3 min-w-0">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#5A6080] dark:text-[#B5BAD6] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#3D9BFF] dark:text-[#6BB4FF]" />
                <span>Estimated End Date</span>
              </div>
              <div className="mt-1 font-display text-2xl sm:text-[28px] font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                {stats.remainingHours <= 0
                  ? 'Goal Reached!'
                  : stats.estimatedEndDate
                    ? formatReadableDate(stats.estimatedEndDate)
                    : 'Set workdays in Bag'}
              </div>
            </div>

            <div className="rounded-[12px] bg-[#EEF5FF] dark:bg-[#1E2446] p-3 flex items-center justify-between text-xs font-bold">
              <span className="text-[#14183A] dark:text-[#F4F6FF] tabular-nums">
                {stats.workdaysLeft} workdays left
              </span>
              <span className="text-[#5A6080] dark:text-[#B5BAD6] tabular-nums">
                {formatHoursPlain(stats.dailyPaceHours)}h/day · skips holidays
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Weekly Hexagon Radar & Milestone Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10">
          <div className="w-1.5 shrink-0 bg-[#3D9BFF]" />
          <div className="flex-1 p-4 space-y-3 min-w-0">
            <h3 className="font-display text-lg font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
              This Week&apos;s Radar (Mon–Fri)
            </h3>
            <WeeklyHexRadar
              points={weeklyPoints}
              targetHours={stats.dailyPaceHours}
            />
          </div>
        </section>

        <section className="lg:col-span-6 rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10">
          <div className="w-1.5 shrink-0 bg-[#FFD23F]" />
          <div className="flex-1 p-4 space-y-3 min-w-0">
            <h3 className="font-display text-lg font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
              Milestone Badges
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {MILESTONE_HOURS.map((hrs) => (
                <HexBadge
                  key={hrs}
                  hours={hrs}
                  unlocked={stats.totalRendered >= hrs}
                />
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Entries */}
      <section className="space-y-3">
        <SlantedHeader title={`Log History (${entries.length})`} tone="success" />

        <div className="space-y-3">
          {entries.map((entry) => {
            const firstRow = entry.rows[0];
            const summary =
              firstRow && firstRow.task !== 'N/a'
                ? firstRow.task
                : firstRow?.project && firstRow.project !== 'N/a'
                  ? firstRow.project
                  : `${entry.rows.length} ${
                      entry.rows.length === 1 ? 'activity' : 'activities'
                    }`;

            return (
              <div
                key={entry.date}
                className="rounded-[20px] bg-white dark:bg-[#262C52] shadow-e1 overflow-hidden flex border border-slate-200/70 dark:border-white/10"
              >
                <div
                  className={`w-1.5 shrink-0 ${
                    entry.isIncomplete ? 'bg-[#FFD23F]' : 'bg-[#4CD07D]'
                  }`}
                />
                <div className="flex-1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-display text-base font-extrabold text-[#14183A] dark:text-[#F4F6FF]">
                        {formatReadableDate(entry.date)}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-[#5A6080] dark:text-[#B5BAD6]">
                        {entry.isIncomplete || !entry.timeOut
                          ? `${formatTime12h(entry.timeIn)} (Incomplete)`
                          : `${formatTime12h(entry.timeIn)} – ${formatTime12h(
                              entry.timeOut
                            )}`}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-[#3D9BFF] dark:text-[#6BB4FF]">
                        {entry.isIncomplete
                          ? 'Pending'
                          : `${formatHoursPlain(entry.hoursRendered)} hrs`}
                      </span>
                    </div>

                    <p className="text-sm text-[#5A6080] dark:text-[#B5BAD6] truncate">
                      {summary}
                      {entry.rows.length > 1
                        ? ` (+${entry.rows.length - 1} more)`
                        : ''}
                    </p>

                    <SyncStatusText status={entry.syncStatus} />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry.date)}
                      className="min-h-[48px] px-4 rounded-full bg-[#EEF5FF] dark:bg-[#1E2446] text-xs font-extrabold text-[#14183A] dark:text-[#F4F6FF] hover:brightness-95 active:scale-[0.96] flex items-center gap-1.5 transition-all"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry.date)}
                      aria-label={`Delete ${entry.date}`}
                      className="min-h-[48px] min-w-[48px] rounded-full bg-[#FF5A5F]/15 text-[#FF5A5F] hover:bg-[#FF5A5F]/25 active:scale-[0.96] flex items-center justify-center transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget
            ? `Delete ${formatShortMonthDay(deleteTarget)}?`
            : 'Delete entry?'
        }
        description="This removes its time and tasks."
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteEntry(deleteTarget);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
