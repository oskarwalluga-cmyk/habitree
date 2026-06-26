// All main views: Today, Habits, Stats, Settings.
import { el, clear, toast } from './dom';
import { store } from './store';
import {
  isScheduled, targetFor, isComplete, countOn, incrementDay, toggleDay, setCount,
  currentStreak, longestStreak, completionRate, totalCompletions,
  heatmapWeeks, overallHeatmap, overallStats, weeklyProgress
} from './habits';
import { renderHeatmap, heatmapLegend } from './heatmap';
import { barChart, lineChart, progressRing } from './charts';
import { renderCalendar } from './calendar';
import { todayKey, prettyDate, WEEKDAY_LABELS } from './dates';
import { openHabitForm } from './habitForm';
import { showUpgrade } from './upgrade';
import {
  levelInfo, refreshBadges, BADGES, xpForCompletion, targetFor as gTarget
} from './game';
import { isPro, FREE_HABIT_LIMIT, canAddHabit } from './pro';
import {
  notificationsSupported, permission, requestPermission, rescheduleReminder, previewNudge
} from './reminders';
import { exportData, importData, readFileAsText } from './backup';
import { PALETTES, setPalette, setMode, effectiveMode } from './theme';

// Award XP + refresh badges after a completion that just *met* its target.
function awardCompletion(habitId: string, metTarget: boolean) {
  const s = store.get();
  const h = s.habits.find((x) => x.id === habitId);
  if (!h) return;
  const streak = currentStreak(h, s.logs[habitId] || {});
  const gained = xpForCompletion(metTarget, streak);
  let newly: string[] = [];
  store.update((st) => {
    st.game.xp += gained;
    newly = refreshBadges(st);
  });
  if (newly.length) {
    const b = BADGES.find((x) => x.id === newly[0]);
    if (b) toast(`${b.emoji} Badge unlocked: ${b.name}!`, 'success');
  }
}

function celebrate(targetEl: HTMLElement) {
  targetEl.classList.remove('pop');
  void targetEl.offsetWidth; // reflow to restart animation
  targetEl.classList.add('pop');
  // tiny confetti burst
  const burst = el('div', { class: 'burst' });
  for (let i = 0; i < 8; i++) {
    const dot = el('span', { class: 'burst-dot' });
    dot.style.setProperty('--a', `${(360 / 8) * i}deg`);
    burst.appendChild(dot);
  }
  targetEl.appendChild(burst);
  setTimeout(() => burst.remove(), 700);
}

// ---- TODAY VIEW ----------------------------------------------------------
export function renderToday(): HTMLElement {
  const root = el('section', { class: 'view view-today' });
  const habits = store.activeHabits();
  const tk = todayKey();
  const now = new Date();

  // Hero: level + today progress
  const li = levelInfo(store.get().game.xp);
  const todays = habits.filter((h) => isScheduled(h, now));
  const doneCount = todays.filter((h) => isComplete(store.get().logs[h.id] || {}, tk, targetFor(h))).length;
  const dayProgress = todays.length ? doneCount / todays.length : 0;

  const hero = el('div', { class: 'today-hero' }, [
    el('div', { class: 'hero-ring' }, [
      progressRing(dayProgress, {
        size: 96, stroke: 9,
        label: `${doneCount}/${todays.length}`,
        sub: 'today'
      })
    ]),
    el('div', { class: 'hero-meta' }, [
      el('div', { class: 'hero-greeting' }, [greeting()]),
      el('div', { class: 'hero-level' }, [
        el('span', { class: 'level-pill' }, [`Lv ${li.level}`]),
        el('span', { class: 'level-title' }, [li.title])
      ]),
      el('div', { class: 'xp-bar', 'aria-label': `${li.intoLevel} of ${li.span} XP` }, [
        el('div', { class: 'xp-fill', style: { width: `${li.progress * 100}%` } }),
      ]),
      el('div', { class: 'xp-text muted small' }, [`${li.intoLevel} / ${li.span} XP to Lv ${li.level + 1}`])
    ])
  ]);
  root.appendChild(hero);

  const header = el('div', { class: 'section-head' }, [
    el('h2', {}, ['Today']),
    el('span', { class: 'muted small' }, [prettyDate(tk)])
  ]);
  root.appendChild(header);

  if (habits.length === 0) {
    root.appendChild(emptyState());
    return root;
  }

  // Scheduled today first, then the rest
  const scheduled = habits.filter((h) => isScheduled(h, now));
  const others = habits.filter((h) => !isScheduled(h, now));

  const list = el('div', { class: 'today-list' });
  scheduled.forEach((h) => list.appendChild(todayCard(h, tk, root)));
  if (others.length) {
    list.appendChild(el('div', { class: 'subhead muted small' }, ['Not scheduled today']));
    others.forEach((h) => list.appendChild(todayCard(h, tk, root, true)));
  }
  root.appendChild(list);

  return root;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Late night 🌙';
  if (h < 12) return 'Good morning ☀️';
  if (h < 18) return 'Good afternoon 🌤️';
  return 'Good evening 🌆';
}

function todayCard(h: any, tk: string, root: HTMLElement, dim = false): HTMLElement {
  const log = store.get().logs[h.id] || {};
  const target = targetFor(h);
  const count = countOn(log, tk);
  const done = isComplete(log, tk, target);
  const streak = currentStreak(h, log);

  const card = el('div', {
    class: 'today-card' + (done ? ' done' : '') + (dim ? ' dim' : ''),
    style: { '--habit-color': h.color }
  });

  const icon = el('button', {
    class: 'habit-icon-btn',
    'aria-label': done ? `Mark ${h.name} not done` : `Complete ${h.name}`,
    onclick: () => completeTap(h, tk, root, icon)
  }, [
    el('span', { class: 'habit-emoji' }, [h.emoji]),
    done ? el('span', { class: 'check-overlay' }, ['✓']) : ''
  ]);

  const info = el('div', { class: 'habit-info' }, [
    el('div', { class: 'habit-name' }, [h.name]),
    el('div', { class: 'habit-sub muted small' }, [freqLabel(h), streak > 0 ? ` · 🔥 ${streak}` : ''])
  ]);
  info.addEventListener('click', () => openHabitForm(h));

  const right = el('div', { class: 'habit-right' });
  if (target > 1) {
    right.appendChild(el('div', { class: 'count-badge' }, [`${count}/${target}`]));
  }
  const completeBtn = el('button', {
    class: 'complete-btn' + (done ? ' is-done' : ''),
    'aria-label': done ? 'Completed' : 'Complete',
    onclick: () => completeTap(h, tk, root, icon)
  }, [done ? '✓ Done' : (target > 1 ? '+1' : 'Complete')]);
  right.appendChild(completeBtn);

  card.appendChild(icon);
  card.appendChild(info);
  card.appendChild(right);
  return card;
}

function completeTap(h: any, tk: string, root: HTMLElement, animTarget: HTMLElement) {
  const log = store.get().logs[h.id] || {};
  const target = targetFor(h);
  const before = countOn(log, tk);
  const wasDone = before >= target;

  store.update((s) => {
    const cur = (s.logs[h.id] || {})[tk] || 0;
    if (target > 1) {
      // increment, wrap to 0 when exceeding target
      const nextVal = cur >= target ? 0 : cur + 1;
      s.logs[h.id] = setCount(s.logs[h.id] || {}, tk, nextVal);
    } else {
      s.logs[h.id] = toggleDay(s.logs[h.id] || {}, tk, target);
    }
  });

  const after = countOn(store.get().logs[h.id] || {}, tk);
  const nowDone = after >= target;
  if (nowDone && !wasDone) {
    awardCompletion(h.id, true);
    celebrate(animTarget);
  } else if (after > before) {
    // partial increment still earns a little xp
    store.update((s) => { s.game.xp += 4; });
  }

  // re-render the today view in place
  const fresh = renderToday();
  root.replaceWith(fresh);
}

function freqLabel(h: any): string {
  const f = h.frequency;
  if (f.type === 'daily') return 'Daily';
  if (f.type === 'weekly') return `${f.timesPerWeek}×/week`;
  if (f.type === 'weekdays') return (f.weekdays || []).map((i: number) => WEEKDAY_LABELS[i].slice(0, 2)).join(' ');
  return '';
}

function emptyState(): HTMLElement {
  return el('div', { class: 'empty-state' }, [
    el('div', { class: 'empty-emoji' }, ['🌱']),
    el('h3', {}, ['Plant your first habit']),
    el('p', { class: 'muted' }, ['Habitree helps you grow good habits, one calm day at a time. Everything stays private on your device.']),
    el('button', { class: 'btn btn-primary', onclick: () => openHabitForm() }, ['+ New habit'])
  ]);
}

// ---- HABITS / HEATMAPS VIEW ---------------------------------------------
export function renderHabits(): HTMLElement {
  const root = el('section', { class: 'view view-habits' });
  const habits = store.activeHabits();

  root.appendChild(el('div', { class: 'section-head' }, [
    el('h2', {}, ['Your habits']),
    el('button', { class: 'btn btn-primary btn-sm', onclick: () => openHabitForm() }, ['+ New'])
  ]));

  if (habits.length === 0) {
    root.appendChild(emptyState());
    return root;
  }

  // overall heatmap card
  const overall = overallHeatmap(habits, store.get().logs, heatWeeks());
  const overallCard = el('div', { class: 'card heat-card' }, [
    el('div', { class: 'card-head' }, [
      el('h3', {}, ['🌳 Overall activity']),
    ]),
    el('div', { class: 'heat-scroll' }, [renderHeatmap({
      weeks: overall,
      color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f9e63',
      ariaLabel: 'Overall completion heatmap',
      onToggle: undefined
    })]),
    heatmapLegend(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f9e63')
  ]);
  root.appendChild(overallCard);

  habits.forEach((h) => root.appendChild(habitCard(h, root)));

  // upsell if at free limit
  if (!isPro() && habits.length >= FREE_HABIT_LIMIT) {
    root.appendChild(el('div', { class: 'upsell-inline', onclick: () => showUpgrade(`You’ve reached the free limit of ${FREE_HABIT_LIMIT} habits.`) }, [
      el('span', {}, ['🌟 Want more than ', String(FREE_HABIT_LIMIT), ' habits? ']),
      el('strong', {}, ['Go Pro →'])
    ]));
  }

  return root;
}

let _heatWeeks = 20;
function heatWeeks(): number {
  // responsive: fewer weeks on narrow screens
  const w = window.innerWidth;
  if (w < 420) return 16;
  if (w < 760) return 20;
  return 26;
}

function habitCard(h: any, root: HTMLElement): HTMLElement {
  const log = store.get().logs[h.id] || {};
  const target = targetFor(h);
  const cur = currentStreak(h, log);
  const best = longestStreak(h, log);
  const rate = completionRate(h, log, 30);
  const total = totalCompletions(log, h);

  const weeks = heatmapWeeks(h, log, heatWeeks());
  const heat = renderHeatmap({
    weeks,
    color: h.color,
    ariaLabel: `${h.name} heatmap`,
    onToggle: (key) => {
      store.update((s) => {
        s.logs[h.id] = toggleDay(s.logs[h.id] || {}, key, target);
        refreshBadges(s);
      });
      const fresh = renderHabits();
      root.replaceWith(fresh);
    }
  });

  const card = el('div', { class: 'card habit-detail-card', style: { '--habit-color': h.color } }, [
    el('div', { class: 'card-head' }, [
      el('div', { class: 'habit-title' }, [
        el('span', { class: 'habit-emoji sm' }, [h.emoji]),
        el('h3', {}, [h.name])
      ]),
      el('button', { class: 'icon-btn', 'aria-label': `Edit ${h.name}`, onclick: () => openHabitForm(h) }, ['✎'])
    ]),
    el('div', { class: 'stat-row' }, [
      stat('🔥 Current', `${cur}`, 'day' + (cur === 1 ? '' : 's')),
      stat('🏆 Longest', `${best}`, 'day' + (best === 1 ? '' : 's')),
      stat('📈 30-day', `${rate}%`, 'done'),
      stat('✅ Total', `${total}`, '')
    ]),
    el('div', { class: 'heat-scroll' }, [heat]),
    weeklyProgressBar(h, log)
  ].filter(Boolean) as HTMLElement[]);

  return card;
}

function weeklyProgressBar(h: any, log: any): HTMLElement | '' {
  if (h.frequency.type !== 'weekly') return '';
  const { done, goal } = weeklyProgress(h, log);
  return el('div', { class: 'weekly-prog' }, [
    el('span', { class: 'muted small' }, [`This week: ${done}/${goal}`]),
    el('div', { class: 'mini-bar' }, [
      el('div', { class: 'mini-fill', style: { width: `${Math.min(100, (done / Math.max(1, goal)) * 100)}%`, background: h.color } })
    ])
  ]);
}

function stat(label: string, value: string, unit: string): HTMLElement {
  return el('div', { class: 'stat' }, [
    el('div', { class: 'stat-value' }, [value, unit ? el('span', { class: 'stat-unit' }, [' ' + unit]) : '']),
    el('div', { class: 'stat-label muted small' }, [label])
  ]);
}

// ---- STATS VIEW ----------------------------------------------------------
export function renderStats(): HTMLElement {
  const root = el('section', { class: 'view view-stats' });
  const habits = store.activeHabits();

  root.appendChild(el('div', { class: 'section-head' }, [el('h2', {}, ['Statistics'])]));

  if (habits.length === 0) {
    root.appendChild(emptyState());
    return root;
  }

  const s = overallStats(habits, store.get().logs);

  // top stat grid
  root.appendChild(el('div', { class: 'stat-grid' }, [
    bigStat('🔥', s.currentStreak, 'Best current streak'),
    bigStat('🏆', s.longestStreak, 'Longest streak ever'),
    bigStat('✅', s.totalCompletions, 'Total completions'),
    bigStat('📈', `${s.completionRate}%`, '30-day completion rate')
  ]));

  // weekly chart
  root.appendChild(el('div', { class: 'card' }, [
    el('div', { class: 'card-head' }, [el('h3', {}, ['Last 7 days'])]),
    lineChart(s.last7, s.last7Labels, { color: 'var(--accent)' })
  ]));

  // best day card
  root.appendChild(el('div', { class: 'card' }, [
    el('div', { class: 'card-head' }, [el('h3', {}, ['Best day of the week'])]),
    el('div', { class: 'best-day' }, [
      el('span', { class: 'best-day-name' }, [WEEKDAY_LABELS[s.bestWeekdayIndex]]),
      el('span', { class: 'muted' }, [`${s.bestWeekdayCount} completions`])
    ])
  ]));

  // monthly (Pro-gated detail)
  if (isPro()) {
    root.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h3', {}, ['Last 6 months']), el('span', { class: 'pro-tag' }, ['PRO'])]),
      barChart(s.monthlyTotals.map((m) => ({ label: m.label, value: m.count })), { color: 'var(--accent)' })
    ]));

    // per-habit advanced table
    const rows = habits.map((h) => {
      const log = store.get().logs[h.id] || {};
      return el('tr', {}, [
        el('td', {}, [`${h.emoji} ${h.name}`]),
        el('td', {}, [`${currentStreak(h, log)}`]),
        el('td', {}, [`${longestStreak(h, log)}`]),
        el('td', {}, [`${completionRate(h, log, 30)}%`]),
        el('td', {}, [`${totalCompletions(log, h)}`])
      ]);
    });
    root.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h3', {}, ['Per-habit breakdown']), el('span', { class: 'pro-tag' }, ['PRO'])]),
      el('div', { class: 'table-scroll' }, [
        el('table', { class: 'stats-table' }, [
          el('thead', {}, [el('tr', {}, [
            el('th', {}, ['Habit']), el('th', {}, ['Cur']), el('th', {}, ['Best']), el('th', {}, ['30d']), el('th', {}, ['Total'])
          ])]),
          el('tbody', {}, rows)
        ])
      ])
    ]));
  } else {
    root.appendChild(el('div', { class: 'card locked-card', onclick: () => showUpgrade('Unlock advanced stats with Pro.') }, [
      el('div', { class: 'lock-emoji' }, ['🔒']),
      el('div', {}, [
        el('strong', {}, ['Advanced stats']),
        el('div', { class: 'muted small' }, ['Monthly trends and per-habit breakdowns. Unlock with Pro.'])
      ]),
      el('span', { class: 'pro-tag' }, ['PRO'])
    ]));
  }

  // Badges
  root.appendChild(renderBadges());

  // Calendar
  root.appendChild(renderCalendar());

  return root;
}

function bigStat(emoji: string, value: any, label: string): HTMLElement {
  return el('div', { class: 'big-stat card' }, [
    el('div', { class: 'big-stat-emoji' }, [emoji]),
    el('div', { class: 'big-stat-value' }, [String(value)]),
    el('div', { class: 'big-stat-label muted small' }, [label])
  ]);
}

function renderBadges(): HTMLElement {
  const s = store.get();
  const earned = new Set(s.game.unlockedBadges);
  const showAll = isPro();
  const card = el('div', { class: 'card' }, [
    el('div', { class: 'card-head' }, [
      el('h3', {}, ['🏅 Badges']),
      el('span', { class: 'muted small' }, [`${earned.size}/${BADGES.length}`])
    ])
  ]);
  const grid = el('div', { class: 'badge-grid' });
  BADGES.forEach((b, i) => {
    const got = earned.has(b.id);
    // free users see earned + the next couple locked; pro sees full showcase
    const visible = showAll || got || i < 5;
    if (!visible) return;
    grid.appendChild(el('div', { class: 'badge' + (got ? ' earned' : ' locked'), title: b.description }, [
      el('div', { class: 'badge-emoji' }, [got ? b.emoji : '🔒']),
      el('div', { class: 'badge-name' }, [b.name]),
      el('div', { class: 'badge-desc muted small' }, [b.description])
    ]));
  });
  card.appendChild(grid);
  if (!showAll) {
    card.appendChild(el('div', { class: 'badge-upsell muted small', onclick: () => showUpgrade('See your full badge showcase with Pro.') }, [
      'Unlock the full badge showcase with Pro →'
    ]));
  }
  return card;
}

// ---- SETTINGS VIEW -------------------------------------------------------
export function renderSettings(): HTMLElement {
  const root = el('section', { class: 'view view-settings' });
  root.appendChild(el('div', { class: 'section-head' }, [el('h2', {}, ['Settings'])]));

  // Appearance
  const appearance = el('div', { class: 'card settings-group' }, [
    el('h3', {}, ['Appearance'])
  ]);
  // mode segmented
  const modeSeg = el('div', { class: 'segmented', role: 'group', 'aria-label': 'Theme mode' });
  (['light', 'dark', 'auto'] as const).forEach((m) => {
    const active = store.get().settings.theme === m;
    modeSeg.appendChild(el('button', {
      class: 'seg-btn' + (active ? ' active' : ''),
      'aria-pressed': String(active),
      onclick: () => { setMode(m); root.replaceWith(renderSettings()); }
    }, [m[0].toUpperCase() + m.slice(1)]));
  });
  appearance.appendChild(settingRow('Theme', modeSeg));

  // palette
  const palRow = el('div', { class: 'palette-row' });
  PALETTES.forEach((p) => {
    const locked = p.pro && !isPro();
    const active = store.get().settings.paletteTheme === p.name && !locked;
    const sw = el('button', {
      class: 'palette-swatch' + (active ? ' active' : '') + (locked ? ' locked' : ''),
      style: { background: p.accent },
      title: p.label + (locked ? ' (Pro)' : ''),
      'aria-label': p.label,
      onclick: () => {
        if (locked) { showUpgrade('Extra themes are a Pro feature.'); return; }
        setPalette(p.name);
        root.replaceWith(renderSettings());
      }
    }, [locked ? el('span', { class: 'swatch-lock' }, ['🔒']) : el('span', { class: 'swatch-emoji' }, [p.emoji])]);
    palRow.appendChild(sw);
  });
  appearance.appendChild(settingRow('Color theme', palRow));
  root.appendChild(appearance);

  // Reminders
  const remCard = el('div', { class: 'card settings-group' }, [el('h3', {}, ['Daily reminder'])]);
  const supported = notificationsSupported();
  if (!supported) {
    remCard.appendChild(el('p', { class: 'muted small' }, ['Notifications aren’t supported in this browser. Habitree still works fully without them.']));
  } else {
    const enabled = store.get().settings.reminderEnabled;
    const toggle = el('button', {
      class: 'switch' + (enabled ? ' on' : ''),
      role: 'switch',
      'aria-checked': String(enabled),
      onclick: async () => {
        const cur = store.get().settings.reminderEnabled;
        if (!cur) {
          const perm = await requestPermission();
          if (perm !== 'granted') {
            toast('Notification permission denied', 'error');
            return;
          }
        }
        store.update((s) => { s.settings.reminderEnabled = !cur; });
        rescheduleReminder();
        root.replaceWith(renderSettings());
      }
    }, [el('span', { class: 'switch-knob' })]);
    remCard.appendChild(settingRow('Enable reminder', toggle));

    const timeInput = el('input', {
      type: 'time',
      class: 'input input-sm',
      value: store.get().settings.reminderTime,
      onchange: (e: any) => {
        store.update((s) => { s.settings.reminderTime = e.target.value; });
        rescheduleReminder();
      }
    });
    remCard.appendChild(settingRow('Time', timeInput));

    if (permission() === 'granted') {
      remCard.appendChild(el('button', { class: 'btn btn-ghost btn-sm', onclick: () => previewNudge() }, ['Preview notification']));
    }
    remCard.appendChild(el('p', { class: 'muted small' }, ['Reminders fire while Habitree is open or installed and running. Your data never leaves your device.']));
  }
  root.appendChild(remCard);

  // Data / backup
  const dataCard = el('div', { class: 'card settings-group' }, [el('h3', {}, ['Backup & data'])]);
  dataCard.appendChild(el('p', { class: 'muted small' }, ['Everything is stored locally. Export a JSON backup or import one to move between devices.']));
  const fileInput = el('input', { type: 'file', accept: 'application/json,.json', style: { display: 'none' } }) as HTMLInputElement;
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    const text = await readFileAsText(f);
    const res = importData(text);
    toast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) location.reload();
  });
  dataCard.appendChild(el('div', { class: 'btn-row' }, [
    el('button', { class: 'btn btn-secondary', onclick: () => exportData() }, ['⬇ Export JSON']),
    el('button', { class: 'btn btn-secondary', onclick: () => fileInput.click() }, ['⬆ Import JSON']),
    fileInput
  ]));
  dataCard.appendChild(el('button', {
    class: 'btn btn-ghost btn-danger btn-sm',
    onclick: () => {
      if (confirm('Erase ALL Habitree data on this device? This cannot be undone.')) {
        store.replaceAll({ version: 1, habits: [], logs: {}, game: { xp: 0, unlockedBadges: [] }, settings: store.get().settings } as any);
        toast('All data erased', 'info');
        location.reload();
      }
    }
  }, ['Erase all data']));
  root.appendChild(dataCard);

  // Pro
  const proCard = el('div', { class: 'card settings-group' }, [el('h3', {}, ['Habitree Pro'])]);
  proCard.appendChild(el('p', { class: 'muted small' }, [
    isPro() ? '🌳 Pro is active. Thank you!' : `Free plan: up to ${FREE_HABIT_LIMIT} habits. Go Pro for unlimited habits, extra themes and advanced stats.`
  ]));
  proCard.appendChild(el('button', { class: 'btn btn-primary', onclick: () => showUpgrade() }, [isPro() ? 'Manage license' : 'Upgrade to Pro']));
  root.appendChild(proCard);

  // About
  root.appendChild(el('div', { class: 'card settings-group about' }, [
    el('h3', {}, ['About']),
    el('p', { class: 'muted small' }, ['Habitree — a calm, private, offline habit tracker. Version 0.1.0.']),
    el('p', { class: 'muted small' }, ['Made by Oskar Walluga.'])
  ]));

  return root;
}

function settingRow(label: string, control: HTMLElement): HTMLElement {
  return el('div', { class: 'setting-row' }, [
    el('span', { class: 'setting-label' }, [label]),
    control
  ]);
}
