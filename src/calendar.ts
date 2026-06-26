// Month calendar view with completion dots.
import { el } from './dom';
import { store } from './store';
import { dateKey, parseKey, MONTH_LABELS, WEEKDAY_SHORT, addDays } from './dates';
import { isComplete, isScheduled, targetFor } from './habits';

let viewMonth = new Date().getMonth();
let viewYear = new Date().getFullYear();
let selectedHabitId: string | 'all' = 'all';

export function renderCalendar(): HTMLElement {
  const root = el('section', { class: 'view view-calendar' });
  const habits = store.activeHabits();

  // header with month nav + habit filter
  const monthTitle = el('h2', { class: 'cal-title' }, [`${MONTH_LABELS[viewMonth]} ${viewYear}`]);
  const prev = el('button', { class: 'icon-btn', 'aria-label': 'Previous month', onclick: () => {
    viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    refresh();
  } }, ['‹']);
  const next = el('button', { class: 'icon-btn', 'aria-label': 'Next month', onclick: () => {
    viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    refresh();
  } }, ['›']);

  const filter = el('select', { class: 'input input-sm', 'aria-label': 'Filter habit', onchange: (e: any) => {
    selectedHabitId = e.target.value;
    refresh();
  } }, [
    el('option', { value: 'all' }, ['All habits']),
    ...habits.map((h) => el('option', { value: h.id }, [`${h.emoji} ${h.name}`]))
  ]) as HTMLSelectElement;
  filter.value = selectedHabitId;

  const header = el('div', { class: 'cal-header' }, [
    el('div', { class: 'cal-nav' }, [prev, monthTitle, next]),
    filter
  ]);
  root.appendChild(header);

  const grid = el('div', { class: 'cal-grid' });
  // weekday labels (Mon..Sun)
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  wd.forEach((d) => grid.appendChild(el('div', { class: 'cal-wd' }, [d])));

  const first = new Date(viewYear, viewMonth, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayK = dateKey(new Date());

  // leading blanks
  for (let i = 0; i < startOffset; i++) {
    grid.appendChild(el('div', { class: 'cal-cell empty' }));
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(viewYear, viewMonth, day);
    const k = dateKey(d);
    const isToday = k === todayK;
    const isFuture = parseKey(k) > parseKey(todayK);

    const dots = el('div', { class: 'cal-dots' });
    let anyDone = false;
    let scheduledHabits = selectedHabitId === 'all' ? habits : habits.filter((h) => h.id === selectedHabitId);
    scheduledHabits.forEach((h) => {
      const log = store.get().logs[h.id] || {};
      const done = isComplete(log, k, targetFor(h));
      if (isScheduled(h, d) || done) {
        if (done) {
          anyDone = true;
          dots.appendChild(el('span', { class: 'cal-dot', style: { background: h.color }, title: h.name }));
        }
      }
    });

    const cell = el('div', {
      class: 'cal-cell' + (isToday ? ' today' : '') + (isFuture ? ' future' : '') + (anyDone ? ' has-done' : ''),
    }, [
      el('span', { class: 'cal-num' }, [String(day)]),
      dots
    ]);
    grid.appendChild(cell);
  }

  root.appendChild(grid);

  if (habits.length === 0) {
    root.appendChild(el('p', { class: 'muted center', style: { marginTop: '16px' } }, ['Add a habit to see your calendar fill in.']));
  }

  function refresh() {
    const fresh = renderCalendar();
    root.replaceWith(fresh);
  }

  return root;
}
