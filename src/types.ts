// Core data model for Habitree

export type FrequencyType = 'daily' | 'weekly' | 'weekdays';

export interface Frequency {
  type: FrequencyType;
  // for 'weekly': how many times per week (1-7)
  timesPerWeek?: number;
  // for 'weekdays': array of weekday indexes 0=Sun .. 6=Sat
  weekdays?: number[];
}

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  frequency: Frequency;
  // optional daily target count; default 1 (a single tap completes)
  targetCount: number;
  note?: string;
  createdAt: string; // ISO date
  archived?: boolean;
  order: number;
}

// Map of dateKey (YYYY-MM-DD) -> count completed that day
export type CompletionLog = Record<string, number>;

export interface HabitData {
  habit: Habit;
  log: CompletionLog;
}

export interface GameState {
  xp: number;
  unlockedBadges: string[]; // badge ids
}

export type ThemeName = 'forest' | 'midnight' | 'sakura' | 'ocean';

export interface Settings {
  theme: 'light' | 'dark' | 'auto';
  paletteTheme: ThemeName;
  reminderEnabled: boolean;
  reminderTime: string; // HH:MM
  licenseKey?: string;
}

export interface AppState {
  version: number;
  habits: Habit[];
  // logs keyed by habit id
  logs: Record<string, CompletionLog>;
  game: GameState;
  settings: Settings;
}
