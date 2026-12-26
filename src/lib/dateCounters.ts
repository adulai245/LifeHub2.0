import { useState, useEffect } from 'react';

/**
 * Returns local calendar date in YYYY-MM-DD format.
 */
export function getTodayStr(baseDate: Date = new Date()): string {
  const d = new Date(baseDate);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
}

/**
 * Returns YYYY-MM-DD shifted by deltaDays from a base YYYY-MM-DD date string.
 */
export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + deltaDays);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
}

/**
 * Calculates whole calendar days elapsed from startDateStr to endDateStr (clamped >= 0).
 */
export function diffDaysBetween(startDateStr: string, endDateStr: string): number {
  if (!startDateStr || !endDateStr) return 0;
  const start = new Date(startDateStr.slice(0, 10) + 'T00:00:00');
  const end = new Date(endDateStr.slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diff = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

/**
 * React hook that keeps today's YYYY-MM-DD string automatically updated
 * when crossing midnight, returning to the tab, or refocusing the window.
 */
export function useTodayStr(): string {
  const [todayStr, setTodayStr] = useState<string>(() => getTodayStr());

  useEffect(() => {
    const syncToday = () => {
      const next = getTodayStr();
      setTodayStr((prev) => (prev === next ? prev : next));
    };

    const interval = window.setInterval(syncToday, 30_000);
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);

    // Also schedule exact midnight refresh
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const msUntilMidnight = Math.max(1000, tomorrow.getTime() - now.getTime());
    const midnightTimer = window.setTimeout(syncToday, msUntilMidnight);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(midnightTimer);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);

  return todayStr;
}

/**
 * Automatically computes current consecutive streak and best-ever streak
 * directly from the array of completed YYYY-MM-DD dates.
 */
export function computeHabitStreaks(
  datesCompleted: string[] = [],
  previousBest = 0,
  todayStr: string = getTodayStr()
): { currentStreak: number; bestStreak: number } {
  const validDates = Array.isArray(datesCompleted)
    ? Array.from(new Set(datesCompleted.filter((d) => typeof d === 'string' && d.length >= 10).map((d) => d.slice(0, 10)))).sort()
    : [];

  if (validDates.length === 0) {
    return {
      currentStreak: 0,
      bestStreak: Number.isFinite(Number(previousBest)) ? Math.max(0, Number(previousBest)) : 0,
    };
  }

  // Longest consecutive run across all recorded dates
  let longest = 1;
  let run = 1;
  for (let i = 1; i < validDates.length; i++) {
    const prev = new Date(validDates[i - 1] + 'T00:00:00');
    const curr = new Date(validDates[i] + 'T00:00:00');
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }

  // Active streak ending today or yesterday
  const set = new Set(validDates);
  let cursor = todayStr;
  if (!set.has(cursor)) {
    cursor = addDaysToDateStr(todayStr, -1);
  }
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDaysToDateStr(cursor, -1);
  }

  const safePrevBest = Number.isFinite(Number(previousBest)) ? Math.max(0, Number(previousBest)) : 0;
  return {
    currentStreak: current,
    bestStreak: Math.max(safePrevBest, longest, current),
  };
}

export interface ElapsedBreakdown {
  totalMs: number;
  totalSeconds: number;
  totalMinutes: number;
  totalHours: number;
  totalDays: number;
  totalWeeks: number;
  exactDays: number;
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * Computes exact live elapsed time from an ISO timestamp or YYYY-MM-DD date string to `nowMs`.
 */
export function computeElapsedBreakdown(startedAt: string, nowMs: number = Date.now()): ElapsedBreakdown {
  if (!startedAt) {
    return {
      totalMs: 0,
      totalSeconds: 0,
      totalMinutes: 0,
      totalHours: 0,
      totalDays: 0,
      totalWeeks: 0,
      exactDays: 0,
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }
  const normalized = startedAt.length === 10 ? `${startedAt}T00:00:00` : startedAt;
  const startDate = new Date(normalized);
  const startMs = Number.isNaN(startDate.getTime()) ? nowMs : startDate.getTime();
  const totalMs = Math.max(0, nowMs - startMs);

  const totalSeconds = Math.floor(totalMs / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);
  const totalWeeks = Math.floor(totalDays / 7);
  const exactDays = totalMs / (1000 * 60 * 60 * 24);

  const years = Math.floor(totalDays / 365);
  const remAfterYears = totalDays % 365;
  const months = Math.floor(remAfterYears / 30);
  const days = remAfterYears % 30;
  const hours = totalHours % 24;
  const minutes = totalMinutes % 60;
  const seconds = totalSeconds % 60;

  return {
    totalMs,
    totalSeconds,
    totalMinutes,
    totalHours,
    totalDays,
    totalWeeks,
    exactDays,
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
  };
}

export interface AbstinenceMilestone {
  days: number;
  label: string;
  title: string;
}

export const ABSTINENCE_MILESTONES: AbstinenceMilestone[] = [
  { days: 1, label: '24h', title: 'Primeiro dia' },
  { days: 3, label: '3d', title: 'Quebra de impulso' },
  { days: 7, label: '7d', title: 'Uma semana' },
  { days: 14, label: '14d', title: 'Duas semanas' },
  { days: 30, label: '30d', title: 'Um mês limpo' },
  { days: 60, label: '60d', title: 'Dois meses' },
  { days: 90, label: '90d', title: 'Trimestre sólido' },
  { days: 180, label: '180d', title: 'Meio ano' },
  { days: 365, label: '1a', title: 'Um ano inteiro' },
];

export function getMilestoneProgress(exactDays: number) {
  const currentMilestone =
    [...ABSTINENCE_MILESTONES].reverse().find((m) => exactDays >= m.days) || null;
  const nextMilestone = ABSTINENCE_MILESTONES.find((m) => exactDays < m.days) || null;

  if (!nextMilestone) {
    return {
      currentMilestone,
      nextMilestone: null,
      progressPct: 100,
      remainingMs: 0,
      remainingLabel: 'Todos os marcos alcançados',
    };
  }

  const prevTargetDays = currentMilestone ? currentMilestone.days : 0;
  const span = Math.max(0.0001, nextMilestone.days - prevTargetDays);
  const progressPct = Math.min(100, Math.max(0, ((exactDays - prevTargetDays) / span) * 100));
  const remainingDaysFloat = Math.max(0, nextMilestone.days - exactDays);
  const remainingMs = remainingDaysFloat * 24 * 60 * 60 * 1000;
  const remTotalHours = Math.floor(remainingMs / (1000 * 60 * 60));
  const remDays = Math.floor(remTotalHours / 24);
  const remHours = remTotalHours % 24;
  const remMinutes = Math.floor((remainingMs / (1000 * 60)) % 60);

  const remainingLabel =
    remDays > 0
      ? `Faltam ${remDays}d ${remHours}h`
      : remHours > 0
        ? `Faltam ${remHours}h ${remMinutes}m`
        : `Faltam ${Math.max(1, remMinutes)}m`;

  return {
    currentMilestone,
    nextMilestone,
    progressPct,
    remainingMs,
    remainingLabel,
  };
}

/**
 * Formats an ISO timestamp or YYYY-MM-DD date string to pt-BR short date (dd/mm/yyyy).
 */
export function formatDatePT(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr.slice(0, 10);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Converts a local Date or ISO string to `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">`.
 */
export function toDateTimeLocalValue(input?: string | Date): string {
  const d = input ? (input instanceof Date ? input : new Date(input.length === 10 ? `${input}T00:00:00` : input)) : new Date();
  if (Number.isNaN(d.getTime())) return toDateTimeLocalValue(new Date());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

