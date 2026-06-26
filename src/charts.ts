// Hand-rolled SVG charts — no chart library.
import { svgEl } from './dom';

// Simple bar chart.
export function barChart(
  data: { label: string; value: number }[],
  opts: { color?: string; height?: number; width?: number; max?: number } = {}
): SVGElement {
  const width = opts.width ?? 320;
  const height = opts.height ?? 140;
  const color = opts.color ?? 'var(--accent)';
  const padBottom = 22;
  const padTop = 8;
  const n = Math.max(1, data.length);
  const max = opts.max ?? Math.max(1, ...data.map((d) => d.value));
  const slot = width / n;
  const barW = Math.min(34, slot * 0.6);

  const svg = svgEl('svg', {
    class: 'chart',
    viewBox: `0 0 ${width} ${height}`,
    width: '100%',
    role: 'img',
    'aria-label': 'Bar chart'
  });

  // baseline
  svg.appendChild(svgEl('line', {
    x1: '0', y1: String(height - padBottom), x2: String(width), y2: String(height - padBottom),
    class: 'chart-axis'
  }));

  data.forEach((d, i) => {
    const cx = i * slot + slot / 2;
    const h = max === 0 ? 0 : ((d.value / max) * (height - padBottom - padTop));
    const y = height - padBottom - h;
    const rect = svgEl('rect', {
      x: String(cx - barW / 2),
      y: String(y),
      width: String(barW),
      height: String(Math.max(h, d.value > 0 ? 3 : 0)),
      rx: '4',
      fill: color,
      class: 'chart-bar'
    });
    rect.appendChild(svgEl('title', {}, [`${d.label}: ${d.value}`]));
    svg.appendChild(rect);

    // value on top
    if (d.value > 0) {
      svg.appendChild(svgEl('text', {
        x: String(cx), y: String(y - 4), class: 'chart-value', 'text-anchor': 'middle'
      }, [String(d.value)]));
    }
    // label
    svg.appendChild(svgEl('text', {
      x: String(cx), y: String(height - 6), class: 'chart-label', 'text-anchor': 'middle'
    }, [d.label]));
  });

  return svg;
}

// Sparkline / line chart for trends.
export function lineChart(
  values: number[],
  labels: string[],
  opts: { color?: string; height?: number; width?: number } = {}
): SVGElement {
  const width = opts.width ?? 320;
  const height = opts.height ?? 120;
  const color = opts.color ?? 'var(--accent)';
  const padBottom = 20;
  const padTop = 10;
  const padX = 8;
  const max = Math.max(1, ...values);
  const n = Math.max(1, values.length);
  const stepX = (width - padX * 2) / Math.max(1, n - 1);

  const svg = svgEl('svg', {
    class: 'chart',
    viewBox: `0 0 ${width} ${height}`,
    width: '100%',
    role: 'img',
    'aria-label': 'Line chart'
  });

  const pts = values.map((v, i) => {
    const x = padX + i * stepX;
    const y = height - padBottom - (v / max) * (height - padBottom - padTop);
    return [x, y] as const;
  });

  // area fill
  if (pts.length > 1) {
    const areaD =
      `M ${pts[0][0]} ${height - padBottom} ` +
      pts.map((p) => `L ${p[0]} ${p[1]}`).join(' ') +
      ` L ${pts[pts.length - 1][0]} ${height - padBottom} Z`;
    svg.appendChild(svgEl('path', { d: areaD, fill: color, opacity: '0.14' }));

    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
    svg.appendChild(svgEl('path', { d: lineD, fill: 'none', stroke: color, 'stroke-width': '2.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  }

  pts.forEach((p, i) => {
    const dot = svgEl('circle', { cx: String(p[0]), cy: String(p[1]), r: '3.5', fill: color });
    dot.appendChild(svgEl('title', {}, [`${labels[i]}: ${values[i]}`]));
    svg.appendChild(dot);
    if (labels[i]) {
      svg.appendChild(svgEl('text', {
        x: String(p[0]), y: String(height - 5), class: 'chart-label', 'text-anchor': 'middle'
      }, [labels[i]]));
    }
  });

  return svg;
}

// Circular progress ring (for level / completion).
export function progressRing(progress: number, opts: { size?: number; stroke?: number; color?: string; label?: string; sub?: string } = {}): SVGElement {
  const size = opts.size ?? 120;
  const stroke = opts.stroke ?? 10;
  const color = opts.color ?? 'var(--accent)';
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(1, progress)));

  const svg = svgEl('svg', {
    class: 'ring',
    viewBox: `0 0 ${size} ${size}`,
    width: String(size),
    height: String(size),
    role: 'img',
    'aria-label': `${Math.round(progress * 100)}% progress`
  });
  svg.appendChild(svgEl('circle', {
    cx: String(size / 2), cy: String(size / 2), r: String(r),
    fill: 'none', stroke: 'var(--heat-empty)', 'stroke-width': String(stroke)
  }));
  svg.appendChild(svgEl('circle', {
    cx: String(size / 2), cy: String(size / 2), r: String(r),
    fill: 'none', stroke: color, 'stroke-width': String(stroke),
    'stroke-dasharray': String(c), 'stroke-dashoffset': String(offset),
    'stroke-linecap': 'round',
    transform: `rotate(-90 ${size / 2} ${size / 2})`,
    class: 'ring-progress'
  }));
  if (opts.label) {
    svg.appendChild(svgEl('text', {
      x: String(size / 2), y: String(size / 2 - 2), 'text-anchor': 'middle', class: 'ring-label'
    }, [opts.label]));
  }
  if (opts.sub) {
    svg.appendChild(svgEl('text', {
      x: String(size / 2), y: String(size / 2 + 16), 'text-anchor': 'middle', class: 'ring-sub'
    }, [opts.sub]));
  }
  return svg;
}
