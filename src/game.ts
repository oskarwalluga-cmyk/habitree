// Gamification: XP, levels and badges.
import type { AppState, Habit } from './types';
import { currentStreak, longestStreak, totalCompletions, targetFor } from './habits';

// XP awarded per single completion tap.
export const XP_PER_COMPLETION = 10;
// Bonus XP when a completion meets the daily target (finishes the habit for the day).
export const XP_TARGET_BONUS = 15;

// Level curve: cumulative XP needed grows quadratically but gently.
// level n requires totalXpForLevel(n). Level 1 starts at 0 XP.
export function totalXpForLevel(level: number): number {
  if (level <= 1) return 0;
  // 100, 250, 450, 700, 1000 ...  -> 50*(n-1)*n
  return 50 * (level - 1) * level;
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (totalXpForLevel(level + 1) <= xp) level++;
  return level;
}

export interface LevelInfo {
  level: number;
  xp: number;
  currentLevelFloor: number;
  nextLevelFloor: number;
  intoLevel: number;
  span: number;
  progress: number; // 0..1
  title: string;
}

const LEVEL_TITLES = [
  'Seedling', 'Sprout', 'Sapling', 'Young Tree', 'Strong Oak',
  'Evergreen', 'Ancient Grove', 'Forest Keeper', 'Nature Sage', 'Worldtree'
];

export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)] || 'Worldtree';
}

export function levelInfo(xp: number): LevelInfo {
  const level = levelForXp(xp);
  const floor = totalXpForLevel(level);
  const next = totalXpForLevel(level + 1);
  const span = Math.max(1, next - floor);
  const intoLevel = xp - floor;
  return {
    level,
    xp,
    currentLevelFloor: floor,
    nextLevelFloor: next,
    intoLevel,
    span,
    progress: Math.min(1, intoLevel / span),
    title: levelTitle(level)
  };
}

// Award XP for a completion event. Returns xp gained.
export function xpForCompletion(metTarget: boolean, streak: number): number {
  let xp = XP_PER_COMPLETION;
  if (metTarget) xp += XP_TARGET_BONUS;
  // streak multiplier: +2 xp per streak day, capped
  xp += Math.min(streak * 2, 40);
  return xp;
}

// ---- Badges --------------------------------------------------------------
export interface Badge {
  id: string;
  name: string;
  emoji: string;
  description: string;
  // predicate over the app state
  earned: (s: AppState) => boolean;
}

function anyHabit(s: AppState, pred: (h: Habit) => boolean): boolean {
  return s.habits.some(pred);
}

export const BADGES: Badge[] = [
  {
    id: 'first-step',
    name: 'First Step',
    emoji: '🌱',
    description: 'Complete a habit for the first time.',
    earned: (s) => s.habits.some((h) => totalCompletions(s.logs[h.id] || {}, h) >= 1)
  },
  {
    id: 'streak-7',
    name: 'Week Warrior',
    emoji: '🔥',
    description: 'Reach a 7-day streak on any habit.',
    earned: (s) => anyHabit(s, (h) => longestStreak(h, s.logs[h.id] || {}) >= 7)
  },
  {
    id: 'streak-30',
    name: 'Month Master',
    emoji: '🌳',
    description: 'Reach a 30-day streak on any habit.',
    earned: (s) => anyHabit(s, (h) => longestStreak(h, s.logs[h.id] || {}) >= 30)
  },
  {
    id: 'streak-100',
    name: 'Centurion',
    emoji: '💯',
    description: 'Reach a 100-day streak on any habit.',
    earned: (s) => anyHabit(s, (h) => longestStreak(h, s.logs[h.id] || {}) >= 100)
  },
  {
    id: 'completions-100',
    name: 'Hundred Club',
    emoji: '🏆',
    description: 'Log 100 total completions.',
    earned: (s) =>
      s.habits.reduce((acc, h) => acc + totalCompletions(s.logs[h.id] || {}, h), 0) >= 100
  },
  {
    id: 'completions-500',
    name: 'Habit Legend',
    emoji: '👑',
    description: 'Log 500 total completions.',
    earned: (s) =>
      s.habits.reduce((acc, h) => acc + totalCompletions(s.logs[h.id] || {}, h), 0) >= 500
  },
  {
    id: 'collector',
    name: 'Gardener',
    emoji: '🪴',
    description: 'Track 5 habits at once.',
    earned: (s) => s.habits.filter((h) => !h.archived).length >= 5
  },
  {
    id: 'level-5',
    name: 'Rising Star',
    emoji: '⭐',
    description: 'Reach level 5.',
    earned: (s) => levelForXp(s.game.xp) >= 5
  },
  {
    id: 'perfect-week',
    name: 'Perfect Week',
    emoji: '✨',
    description: 'Complete every scheduled habit for 7 days running.',
    earned: (s) => {
      if (s.habits.length === 0) return false;
      return s.habits.every((h) => {
        const log = s.logs[h.id] || {};
        return currentStreak(h, log) >= 7 || longestStreak(h, log) >= 7;
      }) && s.habits.length >= 1 && s.habits.some((h) => longestStreak(h, s.logs[h.id] || {}) >= 7);
    }
  }
];

// Recompute which badges are earned; returns newly unlocked badge ids.
export function refreshBadges(s: AppState): string[] {
  const newly: string[] = [];
  for (const b of BADGES) {
    if (!s.game.unlockedBadges.includes(b.id) && b.earned(s)) {
      s.game.unlockedBadges.push(b.id);
      newly.push(b.id);
    }
  }
  return newly;
}

export { targetFor };
