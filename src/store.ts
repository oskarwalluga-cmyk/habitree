// Local-first persistence (localStorage) with a tiny pub/sub store.
import type { AppState, Habit, Settings } from './types';

const STORAGE_KEY = 'habitree.state.v1';
const CURRENT_VERSION = 1;

function defaultSettings(): Settings {
  return {
    theme: 'auto',
    paletteTheme: 'forest',
    reminderEnabled: false,
    reminderTime: '20:00'
  };
}

function defaultState(): AppState {
  return {
    version: CURRENT_VERSION,
    habits: [],
    logs: {},
    game: { xp: 0, unlockedBadges: [] },
    settings: defaultSettings()
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as AppState;
    // shallow migration / defensive defaults
    return {
      version: CURRENT_VERSION,
      habits: parsed.habits ?? [],
      logs: parsed.logs ?? {},
      game: parsed.game ?? { xp: 0, unlockedBadges: [] },
      settings: { ...defaultSettings(), ...(parsed.settings ?? {}) }
    };
  } catch (e) {
    console.warn('Habitree: failed to load state, starting fresh', e);
    return defaultState();
  }
}

type Listener = (state: AppState) => void;

class Store {
  private state: AppState;
  private listeners: Set<Listener> = new Set();

  constructor() {
    this.state = load();
  }

  get(): AppState {
    return this.state;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn(this.state);
  }

  persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn('Habitree: failed to persist', e);
    }
  }

  // Mutators ---------------------------------------------------------------
  update(mutator: (s: AppState) => void) {
    mutator(this.state);
    this.persist();
    this.emit();
  }

  replaceAll(next: AppState) {
    this.state = {
      version: CURRENT_VERSION,
      habits: next.habits ?? [],
      logs: next.logs ?? {},
      game: next.game ?? { xp: 0, unlockedBadges: [] },
      settings: { ...defaultSettings(), ...(next.settings ?? {}) }
    };
    this.persist();
    this.emit();
  }

  // Habit CRUD -------------------------------------------------------------
  addHabit(h: Habit) {
    this.update((s) => {
      s.habits.push(h);
      if (!s.logs[h.id]) s.logs[h.id] = {};
    });
  }

  editHabit(id: string, patch: Partial<Habit>) {
    this.update((s) => {
      const idx = s.habits.findIndex((x) => x.id === id);
      if (idx >= 0) s.habits[idx] = { ...s.habits[idx], ...patch };
    });
  }

  deleteHabit(id: string) {
    this.update((s) => {
      s.habits = s.habits.filter((x) => x.id !== id);
      delete s.logs[id];
    });
  }

  activeHabits(): Habit[] {
    return this.state.habits
      .filter((h) => !h.archived)
      .sort((a, b) => a.order - b.order);
  }
}

export const store = new Store();
export { STORAGE_KEY, CURRENT_VERSION, defaultState };
