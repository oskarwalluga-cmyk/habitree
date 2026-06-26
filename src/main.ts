import './styles.css';
import { el, clear } from './dom';
import { store } from './store';
import { applyTheme, cycleMode, watchSystemTheme, effectiveMode } from './theme';
import { renderToday, renderHabits, renderStats, renderSettings } from './views';
import { openHabitForm } from './habitForm';
import { showUpgrade } from './upgrade';
import { isPro } from './pro';
import { rescheduleReminder } from './reminders';

type Tab = 'today' | 'habits' | 'stats' | 'settings';
let activeTab: Tab = 'today';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '🌿' },
  { id: 'habits', label: 'Habits', icon: '📊' },
  { id: 'stats', label: 'Stats', icon: '📈' },
  { id: 'settings', label: 'Settings', icon: '⚙️' }
];

const appRoot = document.getElementById('app')!;

function renderView(tab: Tab): HTMLElement {
  switch (tab) {
    case 'today': return renderToday();
    case 'habits': return renderHabits();
    case 'stats': return renderStats();
    case 'settings': return renderSettings();
  }
}

function renderShell() {
  clear(appRoot);

  // Top bar
  const modeIcon = () => (effectiveMode() === 'dark' ? '🌙' : '☀️');
  const topbar = el('header', { class: 'topbar' }, [
    el('div', { class: 'brand' }, [
      el('span', { class: 'brand-mark' }, ['🌳']),
      el('span', { class: 'brand-name' }, ['Habitree'])
    ]),
    el('div', { class: 'topbar-actions' }, [
      !isPro()
        ? el('button', { class: 'pro-chip', onclick: () => showUpgrade() }, ['✨ Pro'])
        : el('span', { class: 'pro-chip is-pro', title: 'Pro active' }, ['🌳 Pro']),
      el('button', {
        class: 'icon-btn',
        id: 'theme-toggle',
        'aria-label': 'Toggle theme',
        title: `Theme: ${store.get().settings.theme}`,
        onclick: () => {
          cycleMode();
          const btn = document.getElementById('theme-toggle');
          if (btn) {
            btn.textContent = modeIcon();
            btn.setAttribute('title', `Theme: ${store.get().settings.theme}`);
          }
        }
      }, [modeIcon()])
    ])
  ]);

  // Main scroll area
  const main = el('main', { class: 'main', id: 'main' });
  main.appendChild(renderView(activeTab));

  // Floating add button (only on today/habits)
  const fab = el('button', {
    class: 'fab',
    'aria-label': 'New habit',
    onclick: () => openHabitForm()
  }, ['+']);

  // Footer (inside scroll)
  const footer = el('footer', { class: 'app-footer' }, [
    el('span', {}, ['Habitree · local-first habit tracker']),
    el('span', { class: 'muted' }, ['Made by Oskar Walluga'])
  ]);
  main.appendChild(footer);

  // Bottom nav
  const nav = el('nav', { class: 'bottom-nav', 'aria-label': 'Primary' });
  TABS.forEach((t) => {
    const btn = el('button', {
      class: 'nav-btn' + (t.id === activeTab ? ' active' : ''),
      'aria-current': t.id === activeTab ? 'page' : null,
      onclick: () => {
        activeTab = t.id;
        renderShell();
        document.getElementById('main')?.scrollTo({ top: 0 });
      }
    }, [
      el('span', { class: 'nav-icon' }, [t.icon]),
      el('span', { class: 'nav-label' }, [t.label])
    ]);
    nav.appendChild(btn);
  });

  appRoot.appendChild(topbar);
  appRoot.appendChild(main);
  if (activeTab === 'today' || activeTab === 'habits') appRoot.appendChild(fab);
  appRoot.appendChild(nav);
}

// Seed example data on very first run so the app isn't empty.
function maybeSeed() {
  const s = store.get();
  if (s.habits.length > 0) return;
  if (localStorage.getItem('habitree.seeded')) return;
  localStorage.setItem('habitree.seeded', '1');
  // intentionally left empty — we prefer a friendly empty state.
}

function init() {
  applyTheme();
  watchSystemTheme();
  maybeSeed();
  renderShell();
  rescheduleReminder();

  // Re-render the whole shell when a structure-affecting change happens outside
  // the in-place view handlers — e.g. creating/editing/deleting a habit in the
  // modal, or importing a backup. Per-tap completions re-render their own view,
  // so we deliberately do NOT refresh on every store update (that would wipe the
  // completion animation); only on this explicit event.
  window.addEventListener('habitree:refresh', () => renderShell());
}

init();
