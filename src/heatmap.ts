// Renders a GitHub-style heatmap grid as SVG. Tap a cell to toggle that day.
import { svgEl } from './dom';
import { MONTH_LABELS, WEEKDAY_SHORT, parseKey, prettyDate } from './dates';
import type { HeatCell } from './habits';

const CELL = 14;
const GAP = 3;
const STEP = CELL + GAP;
const TOP = 16; // month label band
const LEFT = 22; // weekday label band

export interface HeatmapOpts {
  weeks: HeatCell[][];
  color?: string; // base accent color for the habit (level 4)
  onToggle?: (key: string) => void;
  ariaLabel?: string;
}

// Blend a hex color toward white by t (0..1)
function lighten(hex: string, t: number): string {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const mix = (ch: number) => Math.round(ch + (255 - ch) * t);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function cellFill(level: number, color: string): string {
  if (level === 0) return 'var(--heat-empty)';
  // level 1..4 -> lighter to full color
  const t = [0, 0.62, 0.4, 0.18, 0][level];
  if (level === 4) return color;
  return lighten(color, t);
}

export function renderHeatmap(opts: HeatmapOpts): SVGElement {
  const { weeks, color = '#2f9e63', onToggle, ariaLabel } = opts;
  const cols = weeks.length;
  const width = LEFT + cols * STEP;
  const height = TOP + 7 * STEP;

  const svg = svgEl('svg', {
    class: 'heatmap',
    viewBox: `0 0 ${width} ${height}`,
    width: String(width),
    height: String(height),
    role: 'img',
    'aria-label': ariaLabel || 'Habit heatmap',
    preserveAspectRatio: 'xMinYMin meet'
  });

  // Month labels along the top
  let lastMonth = -1;
  weeks.forEach((col, wi) => {
    const firstDay = col[0].date;
    const m = firstDay.getMonth();
    if (m !== lastMonth) {
      lastMonth = m;
      const text = svgEl('text', {
        x: String(LEFT + wi * STEP),
        y: '10',
        class: 'heat-month'
      }, [MONTH_LABELS[m]]);
      svg.appendChild(text);
    }
  });

  // Weekday labels (Mon, Wed, Fri)
  // rows are Mon..Sun in heatmapWeeks (startOfWeek = Monday)
  const rowLabels = ['Mon', '', 'Wed', '', 'Fri', '', ''];
  rowLabels.forEach((lbl, r) => {
    if (!lbl) return;
    svg.appendChild(
      svgEl('text', {
        x: '0',
        y: String(TOP + r * STEP + CELL - 3),
        class: 'heat-weekday'
      }, [lbl])
    );
  });

  // Cells
  weeks.forEach((col, wi) => {
    col.forEach((cell, r) => {
      const x = LEFT + wi * STEP;
      const y = TOP + r * STEP;
      const rect = svgEl('rect', {
        x: String(x),
        y: String(y),
        width: String(CELL),
        height: String(CELL),
        rx: '3',
        ry: '3',
        class: 'heat-cell' + (cell.inFuture ? ' future' : '') + (onToggle && !cell.inFuture ? ' clickable' : ''),
        fill: cell.inFuture ? 'transparent' : cellFill(cell.level, color),
        'data-key': cell.key
      });
      const title = cell.inFuture
        ? prettyDate(cell.key)
        : `${prettyDate(cell.key)} — ${cell.count}/${cell.target}`;
      rect.appendChild(svgEl('title', {}, [title]));
      if (onToggle && !cell.inFuture) {
        rect.addEventListener('click', () => onToggle(cell.key));
        rect.setAttribute('tabindex', '0');
        rect.setAttribute('role', 'button');
        rect.addEventListener('keydown', (e: any) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle(cell.key);
          }
        });
      }
      svg.appendChild(rect);
    });
  });

  return svg;
}

// Small legend (Less .. More)
export function heatmapLegend(color = '#2f9e63'): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'heat-legend';
  const less = document.createElement('span');
  less.textContent = 'Less';
  less.className = 'heat-legend-label';
  wrap.appendChild(less);
  [0, 1, 2, 3, 4].forEach((lvl) => {
    const box = document.createElement('span');
    box.className = 'heat-legend-box';
    box.style.background = cellFill(lvl, color);
    wrap.appendChild(box);
  });
  const more = document.createElement('span');
  more.textContent = 'More';
  more.className = 'heat-legend-label';
  wrap.appendChild(more);
  return wrap;
}

export { parseKey };
