// Habit scheduling, completion, streaks and stats — the analytical core.
import type { Habit, CompletionLog } from './types';
import { addDays, dateKey, parseKey, daysBetween, startOfWeek } from './dates';

export function uid(): string {
  return 'h_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// Is this habit *scheduled* on the given date (per its frequency rule)?
export function isScheduled(habit: Habit, d: Date): boolean {
  const f = habit.frequency;
  if (f.type === 'daily') return true;
  if (f.type === 'weekdays') {
    return (f.weekdays ?? []).includes(d.getDay());
  }
  // 'weekly' (X times per week) — every day is an opportunity; the rule is a
  // weekly quota, so we treat any day as schedulable.
  return true;
}

export function targetFor(habit: Habit): number {
  return Math.max(1, habit.targetCount || 1);
}

// Has the habit been completed (met its target) on date key?
export function isComplete(log: CompletionLog, key: string, target: number): boolean {
  return (log[key] || 0) >= target;
}

export function countOn(log: CompletionLog, key: string): number {
  return log[key] || 0;
}

// Toggle a full completion for a day (used by heatmap cells / calendar).
export function toggleDay(log: CompletionLog, key: string, target: number): CompletionLog {
  const next = { ...log };
  if ((next[key] || 0) >= target) {
    delete next[key];
  } else {
    next[key] = target;
  }
  return next;
}

// Increment count for a day (used by Today one-tap). Wraps back to 0 once over target+... no: just increment, cap optional.
export function incrementDay(log: CompletionLog, key: string): CompletionLog {
  const next = { ...log };
  next[key] = (next[key] || 0) + 1;
  return next;
}

export function setCount(log: CompletionLog, key: string, count: number): CompletionLog {
  const next = { ...log };
  if (count <= 0) delete next[key];
  else next[key] = count;
  return next;
}

// ---- Streaks -------------------------------------------------------------
// A streak counts consecutive *scheduled* days that were completed, walking
// backwards from today. Days not scheduled are skipped (don't break streak).
export function currentStreak(habit: Habit, log: CompletionLog, refDate = new Date()): number {
  const target = targetFor(habit);
  let streak = 0;
  let cursor = new Date(refDate);
  // Allow today to be incomplete without breaking a streak that ran up to yesterday.
  const todayK = dateKey(cursor);
  if (!isComplete(log, todayK, target) && isScheduled(habit, cursor)) {
    cursor = addDays(cursor, -1);
  }
  // Walk back up to ~2 years max for safety.
  for (let i = 0; i < 800; i++) {
    const k = dateKey(cursor);
    if (parseKey(k) < parseKey(habit.createdAt) && !log[k]) break;
    if (isScheduled(habit, cursor)) {
      if (isComplete(log, k, target)) {
        streak++;
      } else {
        break;
      }
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(habit: Habit, log: CompletionLog): number {
  const target = targetFor(habit);
  const keys = Object.keys(log)
    .filter((k) => isComplete(log, k, target))
    .sort();
  if (keys.length === 0) return 0;

  // Build a set for O(1) lookups, walk every completed day forward.
  const done = new Set(keys);
  let best = 0;
  for (const startK of keys) {
    // only start a run if previous scheduled day was NOT done (run start)
    const prev = addDays(parseKey(startK), -1);
    let prevScheduledDone = false;
    // find the nearest previous scheduled day
    let p = new Date(prev);
    for (let i = 0; i < 14; i++) {
      if (isScheduled(habit, p)) {
        prevScheduledDone = done.has(dateKey(p));
        break;
      }
      p = addDays(p, -1);
    }
    if (prevScheduledDone) continue; // not a run start

    // walk forward counting scheduled+done
    let run = 0;
    let c = parseKey(startK);
    for (let i = 0; i < 800; i++) {
      if (isScheduled(habit, c)) {
        if (done.has(dateKey(c))) run++;
        else break;
      }
      c = addDays(c, 1);
    }
    if (run > best) best = run;
  }
  return best;
}

// Completion rate over the last N days (scheduled days only).
export function completionRate(habit: Habit, log: CompletionLog, days = 30, refDate = new Date()): number {
  const target = targetFor(habit);
  let scheduled = 0;
  let done = 0;
  const created = parseKey(habit.createdAt);
  for (let i = 0; i < days; i++) {
    const d = addDays(refDate, -i);
    if (parseKey(dateKey(d)) < parseKey(dateKey(created))) continue;
    if (isScheduled(habit, d)) {
      scheduled++;
      if (isComplete(log, dateKey(d), target)) done++;
    }
  }
  if (scheduled === 0) return 0;
  return Math.round((done / scheduled) * 100);
}

export function totalCompletions(log: CompletionLog, habit: Habit): number {
  const target = targetFor(habit);
  return Object.keys(log).filter((k) => isComplete(log, k, target)).length;
}

// ---- Heatmap data --------------------------------------------------------
export interface HeatCell {
  key: string;
  date: Date;
  count: number;
  target: number;
  level: 0 | 1 | 2 | 3 | 4; // intensity bucket
  scheduled: boolean;
  inFuture: boolean;
}

// Returns weeks (columns) of 7 days (rows, Mon..Sun) for the last `weeks` weeks.
export function heatmapWeeks(habit: Habit, log: CompletionLog, weeks = 20, refDate = new Date()): HeatCell[][] {
  const target = targetFor(habit);
  const end = startOfWeek(addDays(refDate, 7)); // include current week fully
  const start = addDays(end, -weeks * 7);
  const cols: HeatCell[][] = [];
  let cursor = new Date(start);
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let dRow = 0; dRow < 7; dRow++) {
      const k = dateKey(cursor);
      const count = log[k] || 0;
      const inFuture = parseKey(k) > parseKey(dateKey(refDate));
      let level: HeatCell['level'] = 0;
      if (count > 0) {
        const ratio = count / target;
        if (ratio >= 1) level = 4;
        else if (ratio >= 0.66) level = 3;
        else if (ratio >= 0.33) level = 2;
        else level = 1;
      }
      col.push({
        key: k,
        date: new Date(cursor),
        count,
        target,
        level,
        scheduled: isScheduled(habit, cursor),
        inFuture
      });
      cursor = addDays(cursor, 1);
    }
    cols.push(col);
  }
  return cols;
}

// Merge multiple habit logs into an "overall" intensity per day for the combined heatmap.
export function overallHeatmap(
  habits: Habit[],
  logs: Record<string, CompletionLog>,
  weeks = 20,
  refDate = new Date()
): HeatCell[][] {
  const end = startOfWeek(addDays(refDate, 7));
  const start = addDays(end, -weeks * 7);
  const cols: HeatCell[][] = [];
  let cursor = new Date(start);
  const maxHabits = Math.max(1, habits.length);
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let dRow = 0; dRow < 7; dRow++) {
      const k = dateKey(cursor);
      let completed = 0;
      let scheduled = 0;
      for (const h of habits) {
        if (isScheduled(h, cursor)) {
          scheduled++;
          if (isComplete(logs[h.id] || {}, k, targetFor(h))) completed++;
        }
      }
      const inFuture = parseKey(k) > parseKey(dateKey(refDate));
      let level: HeatCell['level'] = 0;
      const denom = scheduled || maxHabits;
      const ratio = completed / denom;
      if (completed > 0) {
        if (ratio >= 1) level = 4;
        else if (ratio >= 0.66) level = 3;
        else if (ratio >= 0.33) level = 2;
        else level = 1;
      }
      col.push({
        key: k,
        date: new Date(cursor),
        count: completed,
        target: denom,
        level,
        scheduled: scheduled > 0,
        inFuture
      });
      cursor = addDays(cursor, 1);
    }
    cols.push(col);
  }
  return cols;
}

// ---- Aggregate dashboard stats ------------------------------------------
export interface OverallStats {
  totalCompletions: number;
  currentStreak: number; // best across habits
  longestStreak: number; // best across habits
  completionRate: number; // avg across habits last 30d
  bestWeekdayIndex: number; // 0..6 (Sun..Sat)
  bestWeekdayCount: number;
  last7: number[]; // completions per day for last 7 days (old->new)
  last7Labels: string[];
  monthlyTotals: { label: string; count: number }[]; // last 6 months
}

export function overallStats(
  habits: Habit[],
  logs: Record<string, CompletionLog>,
  refDate = new Date()
): OverallStats {
  let total = 0;
  let bestCurrent = 0;
  let bestLongest = 0;
  let rateSum = 0;
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];

  for (const h of habits) {
    const log = logs[h.id] || {};
    const target = targetFor(h);
    total += totalCompletions(log, h);
    bestCurrent = Math.max(bestCurrent, currentStreak(h, log, refDate));
    bestLongest = Math.max(bestLongest, longestStreak(h, log));
    rateSum += completionRate(h, log, 30, refDate);
    for (const k of Object.keys(log)) {
      if (isComplete(log, k, target)) {
        weekdayCounts[parseKey(k).getDay()]++;
      }
    }
  }

  let bestWeekdayIndex = 0;
  for (let i = 1; i < 7; i++) {
    if (weekdayCounts[i] > weekdayCounts[bestWeekdayIndex]) bestWeekdayIndex = i;
  }

  // last 7 days of total completions across all habits
  const last7: number[] = [];
  const last7Labels: string[] = [];
  const wkLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(refDate, -i);
    const k = dateKey(d);
    let c = 0;
    for (const h of habits) {
      if (isComplete(logs[h.id] || {}, k, targetFor(h))) c++;
    }
    last7.push(c);
    last7Labels.push(wkLabels[d.getDay()]);
  }

  // last 6 months totals
  const monthlyTotals: { label: string; count: number }[] = [];
  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let m = 5; m >= 0; m--) {
    const d = new Date(refDate.getFullYear(), refDate.getMonth() - m, 1);
    const y = d.getFullYear();
    const mo = d.getMonth();
    let c = 0;
    for (const h of habits) {
      const log = logs[h.id] || {};
      const target = targetFor(h);
      for (const k of Object.keys(log)) {
        const kd = parseKey(k);
        if (kd.getFullYear() === y && kd.getMonth() === mo && isComplete(log, k, target)) c++;
      }
    }
    monthlyTotals.push({ label: monthLabels[mo], count: c });
  }

  return {
    totalCompletions: total,
    currentStreak: bestCurrent,
    longestStreak: bestLongest,
    completionRate: habits.length ? Math.round(rateSum / habits.length) : 0,
    bestWeekdayIndex,
    bestWeekdayCount: weekdayCounts[bestWeekdayIndex],
    last7,
    last7Labels,
    monthlyTotals
  };
}

// Weekly progress for an "X times per week" habit (current week).
export function weeklyProgress(habit: Habit, log: CompletionLog, refDate = new Date()): { done: number; goal: number } {
  const goal = habit.frequency.timesPerWeek ?? 0;
  const target = targetFor(habit);
  const ws = startOfWeek(refDate);
  let done = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    if (isComplete(log, dateKey(d), target)) done++;
  }
  return { done, goal };
}

export { daysBetween };
