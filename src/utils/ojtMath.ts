import type { DailyEntry, ProfileSettings } from '../types/ojt';

export const DEFAULT_HOLIDAYS: string[] = [
  '2026-12-24',
  '2026-12-25',
  '2026-12-30',
  '2026-12-31',
  '2027-01-01',
  '2027-03-25',
  '2027-03-26',
];

export const DEFAULT_PROFILE: ProfileSettings = {
  id: 'profile',
  name: 'Andrei M. Acosta',
  school: 'Bulacan State University',
  position: 'DISD Intern',
  office: 'Microgenesis Business Systems (DISD)',
  department: 'ITSD – Digital Innovation Group',
  requiredHours: 600,
  startDate: '2026-12-14',
  workdays: [1, 2, 3, 4, 5],
  defaultTimeIn: '08:30',
  defaultTimeOut: '18:30',
  lunchStart: '12:00',
  lunchEnd: '13:00',
  lunchHours: 1,
  holidays: [...DEFAULT_HOLIDAYS],
  theme: 'system',
  reduceAnimations: false,
  lastSyncAt: null,
  celebratedMilestones: [],
};

export function getTodayLocalISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentYearMonth(): string {
  return getTodayLocalISO().slice(0, 7);
}

export function parseTimeToMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * Calculates hours rendered = (timeOut - timeIn) - lunch (only if range covers 12:00-1:00 PM),
 * rounded to nearest 0.25 hour. 8:30 AM to 6:30 PM = 9.
 */
export function calculateHoursRendered(
  timeIn: string,
  timeOut: string,
  lunchStart = '12:00',
  lunchEnd = '13:00',
  lunchHours = 1
): number {
  const inMin = parseTimeToMinutes(timeIn);
  const outMin = parseTimeToMinutes(timeOut);
  if (inMin === null || outMin === null || outMin <= inMin) return 0;

  let totalHours = (outMin - inMin) / 60;

  const lStart = parseTimeToMinutes(lunchStart);
  const lEnd = parseTimeToMinutes(lunchEnd);
  if (lStart !== null && lEnd !== null && inMin <= lStart && outMin >= lEnd) {
    totalHours -= lunchHours;
  }

  return Math.max(0, Math.round(totalHours * 4) / 4);
}

export function formatTime12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return '';
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatHoursPlain(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '0';
  const rounded = Math.round(hours * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function formatDarHoursLabel(hours: number): string {
  const num = formatHoursPlain(hours);
  return `${num} ${hours === 1 ? 'hour' : 'hours'}`;
}

export function formatDateMMDDYYYY(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${m}/${d}/${y}`;
}

export function formatDateDashedMMDDYYYY(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${m}-${d}-${y}`;
}

export function formatReadableDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatMonthYear(yearMonth: string): string {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return yearMonth;
  const [y, m] = yearMonth.split('-').map(Number);
  return `${MONTH_NAMES[m - 1] ?? ''} ${y}`;
}

export function formatMonthYearFileSlug(yearMonth: string): string {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return yearMonth;
  const [y, m] = yearMonth.split('-').map(Number);
  return `${MONTH_NAMES[m - 1] ?? 'Month'}-${y}`;
}

export function getDaysInMonth(yearMonth: string): number {
  const [y, m] = yearMonth.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function getLastNameUpper(fullName: string): string {
  const cleaned = fullName.trim().replace(/[^a-zA-Z0-9\s-]/g, '');
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'INTERN';
  return parts[parts.length - 1].toUpperCase();
}

export function getDarFileName(profileName: string, isoDate: string): string {
  return `DAR_${getLastNameUpper(profileName)}_${formatDateDashedMMDDYYYY(isoDate)}.docx`;
}

export function getDtrFileName(profileName: string, yearMonth: string): string {
  return `DTR_${getLastNameUpper(profileName)}_${formatMonthYearFileSlug(yearMonth)}.docx`;
}

export function getTotalRenderedHours(entries: DailyEntry[]): number {
  return entries.reduce((sum, entry) => {
    if (entry.isIncomplete || !entry.timeOut) return sum;
    return sum + (entry.hoursRendered || 0);
  }, 0);
}

export function getCumulativeHoursThroughMonth(
  entries: DailyEntry[],
  yearMonth: string
): number {
  return entries.reduce((sum, entry) => {
    if (entry.isIncomplete || !entry.timeOut) return sum;
    if (entry.date.slice(0, 7) <= yearMonth) {
      return sum + (entry.hoursRendered || 0);
    }
    return sum;
  }, 0);
}

export interface EstimatedCompletion {
  totalRendered: number;
  remainingHours: number;
  progressPercent: number;
  workdaysLeft: number;
  estimatedEndDate: string | null;
  dailyPaceHours: number;
}

export function getEstimatedCompletion(
  entries: DailyEntry[],
  profile: ProfileSettings,
  referenceDateIso?: string
): EstimatedCompletion {
  const totalRendered = Math.round(getTotalRenderedHours(entries) * 100) / 100;
  const required = Math.max(1, profile.requiredHours || 600);
  const remainingHours = Math.max(0, Math.round((required - totalRendered) * 100) / 100);
  const progressPercent = Math.min(100, Math.round((totalRendered / required) * 1000) / 10);

  const dailyPaceHours =
    calculateHoursRendered(
      profile.defaultTimeIn,
      profile.defaultTimeOut,
      profile.lunchStart,
      profile.lunchEnd,
      profile.lunchHours
    ) || 9;

  if (remainingHours <= 0 || profile.workdays.length === 0) {
    return {
      totalRendered,
      remainingHours,
      progressPercent,
      workdaysLeft: 0,
      estimatedEndDate: remainingHours <= 0 ? (referenceDateIso ?? getTodayLocalISO()) : null,
      dailyPaceHours,
    };
  }

  const workdaysLeft = Math.ceil(remainingHours / dailyPaceHours);
  const holidaySet = new Set(profile.holidays);
  const workdaySet = new Set(profile.workdays);

  const refIso = referenceDateIso ?? getTodayLocalISO();
  const [ry, rm, rd] = refIso.split('-').map(Number);
  const cursor = new Date(ry, rm - 1, rd);

  let counted = 0;
  let safety = 0;
  let estimatedEndDate: string | null = null;

  while (counted < workdaysLeft && safety < 2500) {
    cursor.setDate(cursor.getDate() + 1);
    safety += 1;
    const dow = cursor.getDay();
    const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
      cursor.getDate()
    ).padStart(2, '0')}`;

    if (workdaySet.has(dow) && !holidaySet.has(iso)) {
      counted += 1;
      if (counted === workdaysLeft) {
        estimatedEndDate = iso;
      }
    }
  }

  return {
    totalRendered,
    remainingHours,
    progressPercent,
    workdaysLeft,
    estimatedEndDate,
    dailyPaceHours,
  };
}

export function getCurrentTimeHHmm(now = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

export function formatElapsedSince(timeInHHmm: string, now = new Date()): string {
  const inMin = parseTimeToMinutes(timeInHHmm);
  if (inMin === null) return '00:00:00';
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    Math.floor(inMin / 60),
    inMin % 60,
    0
  );
  const diffSec = Math.max(0, Math.floor((now.getTime() - start.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(
    s
  ).padStart(2, '0')}`;
}

export function formatShortMonthDay(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getFirstPastIncompleteEntry(
  entries: DailyEntry[],
  todayIso: string
): DailyEntry | undefined {
  return entries
    .filter((e) => e.date < todayIso && (e.isIncomplete || !e.timeOut))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

export interface WeekdayRadarPoint {
  dayLabel: string;
  hours: number;
  dateIso: string;
}

export function getWeeklyMonToFriHours(
  entries: DailyEntry[],
  referenceDateIso?: string
): WeekdayRadarPoint[] {
  const ref = referenceDateIso ?? getTodayLocalISO();
  const [y, m, d] = ref.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(dt);
  monday.setDate(dt.getDate() + diffToMon);

  const byDate = new Map(entries.map((e) => [e.date, e]));
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  return labels.map((dayLabel, idx) => {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + idx);
    const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(cur.getDate()).padStart(2, '0')}`;
    const entry = byDate.get(iso);
    const hours =
      entry && !entry.isIncomplete && entry.timeOut ? entry.hoursRendered : 0;
    return { dayLabel, hours, dateIso: iso };
  });
}

export function getWorkdayStreak(
  entries: DailyEntry[],
  profile: ProfileSettings
): number {
  const completedSet = new Set(
    entries
      .filter((e) => !e.isIncomplete && Boolean(e.timeOut) && e.hoursRendered > 0)
      .map((e) => e.date)
  );
  if (completedSet.size === 0) return 0;

  const holidaySet = new Set(profile.holidays);
  const workdaySet = new Set(profile.workdays);
  const todayIso = getTodayLocalISO();
  const [y, m, d] = todayIso.split('-').map(Number);
  const cursor = new Date(y, m - 1, d);

  let streak = 0;
  let started = false;
  for (let i = 0; i < 400; i++) {
    const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(cursor.getDate()).padStart(2, '0')}`;
    const dow = cursor.getDay();
    const isScheduledWorkday = workdaySet.has(dow) && !holidaySet.has(iso);

    if (completedSet.has(iso)) {
      streak += 1;
      started = true;
    } else if (iso === todayIso && !started) {
      // Today hasn't finished yet; don't break streak before checking yesterday
    } else if (isScheduledWorkday) {
      break;
    }

    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const MILESTONE_HOURS = [100, 200, 300, 400, 500, 600] as const;

export function getEarnedMilestones(totalHours: number): number[] {
  return MILESTONE_HOURS.filter((m) => totalHours >= m);
}

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration errors
  }
}

export function formatLastSyncLabel(ts?: number | null): string {
  if (!ts) return 'Not synced to Drive yet';
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

