// Optional local reminders via the Notification API. Degrades gracefully when
// notifications are unsupported or denied. This is a best-effort, in-tab
// scheduler (no service-worker push) — a gentle daily nudge while the app is
// open or installed and running.
import { store } from './store';

let timer: number | undefined;

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function permission(): NotificationPermission | 'unsupported' {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function fireNudge() {
  if (permission() !== 'granted') return;
  const habits = store.get().habits.filter((h) => !h.archived);
  const body =
    habits.length > 0
      ? `You have ${habits.length} habit${habits.length === 1 ? '' : 's'} growing. Tend your tree today! 🌳`
      : 'Plant your first habit and start growing today. 🌱';
  try {
    new Notification('Habitree', {
      body,
      icon: './icon.svg',
      badge: './favicon.svg',
      tag: 'habitree-daily'
    });
  } catch {
    /* ignore */
  }
}

function msUntil(timeHHMM: string): number {
  const [h, m] = timeHHMM.split(':').map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(h || 20, m || 0, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime() - now.getTime();
}

// (Re)schedule the daily reminder based on current settings.
export function rescheduleReminder() {
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
  const s = store.get().settings;
  if (!s.reminderEnabled) return;
  if (permission() !== 'granted') return;

  const delay = msUntil(s.reminderTime);
  timer = window.setTimeout(() => {
    fireNudge();
    rescheduleReminder(); // chain for the next day
  }, delay);
}

// Optional: fire a sample nudge so the user can preview it.
export function previewNudge() {
  fireNudge();
}
