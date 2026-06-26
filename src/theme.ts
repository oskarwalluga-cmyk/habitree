// Theme management: light/dark/auto + color palette themes.
import { store } from './store';
import { isPro } from './pro';
import type { ThemeName } from './types';

export interface PaletteDef {
  name: ThemeName;
  label: string;
  emoji: string;
  pro: boolean;
  // accent + accent-soft for light and dark; CSS vars set on :root
  accent: string;
  accentSoft: string;
}

export const PALETTES: PaletteDef[] = [
  { name: 'forest', label: 'Forest', emoji: '🌲', pro: false, accent: '#2f9e63', accentSoft: '#a7e8c4' },
  { name: 'midnight', label: 'Midnight', emoji: '🌌', pro: true, accent: '#6d8bff', accentSoft: '#b9c6ff' },
  { name: 'sakura', label: 'Sakura', emoji: '🌸', pro: true, accent: '#e86a9c', accentSoft: '#f7c1d8' },
  { name: 'ocean', label: 'Ocean', emoji: '🌊', pro: true, accent: '#1fb6c9', accentSoft: '#a6ecf3' }
];

export function effectiveMode(): 'light' | 'dark' {
  const t = store.get().settings.theme;
  if (t === 'auto') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return t;
}

export function applyTheme() {
  const settings = store.get().settings;
  const mode = effectiveMode();
  document.documentElement.setAttribute('data-mode', mode);

  // pick palette (fall back to forest if a pro palette is set but not pro)
  let palette = PALETTES.find((p) => p.name === settings.paletteTheme) || PALETTES[0];
  if (palette.pro && !isPro()) palette = PALETTES[0];

  document.documentElement.setAttribute('data-palette', palette.name);
  document.documentElement.style.setProperty('--accent', palette.accent);
  document.documentElement.style.setProperty('--accent-soft', palette.accentSoft);

  // update theme-color meta for mobile chrome
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', mode === 'dark' ? '#0f1713' : palette.accent);
}

export function cycleMode() {
  store.update((s) => {
    const order: Array<'light' | 'dark' | 'auto'> = ['light', 'dark', 'auto'];
    const i = order.indexOf(s.settings.theme);
    s.settings.theme = order[(i + 1) % order.length];
  });
  applyTheme();
}

export function setMode(mode: 'light' | 'dark' | 'auto') {
  store.update((s) => {
    s.settings.theme = mode;
  });
  applyTheme();
}

export function setPalette(name: ThemeName) {
  store.update((s) => {
    s.settings.paletteTheme = name;
  });
  applyTheme();
}

// react to OS theme changes when in auto mode
export function watchSystemTheme() {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => {
    if (store.get().settings.theme === 'auto') applyTheme();
  };
  if (mq.addEventListener) mq.addEventListener('change', handler);
  else if ((mq as any).addListener) (mq as any).addListener(handler);
}
