// Los gráficos, en SVG. Todos reciben datos ya calculados y llevan un texto que los cuenta para quien no los ve.
import { el, svg } from './dom.js';
import { dateOf, hm, minutesOf, num, dec, dayKey, MONTHS, weekdayLetter } from './health.js';

export const STAGES = { awake: ['Despierta', 'var(--awake)', 88], rem: ['REM', 'var(--rem)', 66], light: ['Liviano', 'var(--light)', 44], deep: ['Profundo', 'var(--deep)', 22], asleep: ['Sin etapas', 'var(--light)', 44] };
export const stageTotals = (sleep) => {
  const totals = { rem: 0, light: 0, deep: 0, awake: 0, asleep: 0 };
  sleep.stages.forEach(([type, m]) => { totals[type] += m; });
  return totals;
};

/** Las etapas de la noche, de izquierda a derecha. */
export function sleepChart(sleep) {
  const total = sleep.stages.reduce((sum, [, m]) => sum + m, 0);
  let x = 0;
  const bars = sleep.stages.map(([type, m]) => {
    const width = (m / total) * 340;
    const [, color, height] = STAGES[type];
    const bar = svg('rect', { x: x + 0.75, y: 90 - height, width: Math.max(2, width - 1.5), height, rx: Math.min(4, Math.max(1, width / 3)), fill: color });
    x += width;
    return bar;
  });
  const totals = stageTotals(sleep);
  return svg('svg', { viewBox: '0 0 340 90', class: 'chart', role: 'img', 'aria-label': Object.entries(totals).filter(([, m]) => m > 0).map(([type, m]) => `${STAGES[type][0]} ${hm(m)}`).join(', ') }, bars);
}

/** El lugar de cada gráfico de Hoy: en un cuadrado, en un cuadrado estirado y en una tarjeta grande. */
const MINI = { square: [144, 52, 6], wide: [340, 52, 12], big: [340, 98, 12] };

/** Barritas (7 días) para las tarjetas de Hoy. values: número o null. Con objetivo, también su línea. */
export function miniBars(values, target, color, label, shape = 'square') {
  const [width, height, gap] = MINI[shape];
  const bar = (width - gap * (values.length - 1)) / values.length;
  const max = Math.max((target ?? 0) * 1.15, ...values.map((v) => v ?? 0)) || 1;
  const y = height - 2 - ((target ?? 0) / max) * (height - 4);
  return svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart mini', role: 'img', 'aria-label': label },
    values.map((value, i) => {
      const tall = Math.max(value ? 3 : 0, ((value ?? 0) / max) * (height - 4));
      return svg('rect', { x: i * (bar + gap), y: height - 2 - tall, width: bar, height: tall, rx: 4, fill: i === values.length - 1 ? color : 'var(--bar)' });
    }),
    target ? svg('line', { x1: 0, x2: width, y1: y, y2: y, class: 'goal-line' }) : null);
}

/** Cuánto va del total: un círculo con el valor adentro. share: 0 a 1 (más que eso es el círculo entero). */
export function progressRing(share, value, percent, color, label) {
  const done = Math.min(1, Math.max(0, share));
  const size = Math.min(23, 118 / Math.max(1, value.length));
  return svg('svg', { viewBox: '0 0 100 100', class: 'ring', role: 'img', 'aria-label': label },
    svg('circle', { cx: 50, cy: 50, r: 44, class: 'ring-track' }),
    done > 0 && svg('circle', { cx: 50, cy: 50, r: 44, pathLength: 100, 'stroke-dasharray': `${(done * 100).toFixed(1)} 200`, transform: 'rotate(-90 50 50)', class: 'ring-done', stroke: color }),
    svg('text', { x: 50, y: percent ? 53 : 50 + size * 0.35, 'text-anchor': 'middle', 'font-size': size.toFixed(1), class: 'ring-value' }, value),
    percent && svg('text', { x: 50, y: 70, 'text-anchor': 'middle', 'font-size': 12.5, class: 'ring-percent' }, percent));
}

export function sparkline(values, label, shape = 'square') {
  const [width, height] = MINI[shape];
  if (values.length < 2) return svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart mini', 'aria-hidden': 'true' });
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const points = values.map((v, i) => [4 + (i / (values.length - 1)) * (width - 10), height - 8 - ((v - min) / (max - min || 1)) * (height - 18)]);
  const [x, y] = points.at(-1);
  return svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart mini', role: 'img', 'aria-label': label },
    svg('polyline', { points: points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '), class: 'line' }), svg('circle', { cx: x, cy: y, r: 5, fill: 'var(--accent-text)' }));
}

/**
 * Barras por día (7 o 30) con la línea del objetivo. days: [{ key, value, color, today }]. onPick(key) al tocar un día.
 */
export function dayBars(days, target, { format = num, onPick, showValues = days.length <= 7, label }) {
  const max = Math.max(target * 1.12, ...days.map((d) => d.value ?? 0), 1);
  return el('div', { class: 'bars', role: 'group', 'aria-label': label, style: { '--count': days.length, '--goal': String(target / max) } },
    el('div', { class: 'bars-goal', 'aria-hidden': 'true' }),
    days.map((d, i) => el('button', { type: 'button', class: `bar ${d.today ? 'is-today' : ''}`, 'aria-label': `${d.name}: ${d.value == null ? 'sin datos' : format(d.value)}`, onclick: () => onPick(d.key) },
      el('span', { class: 'bar-track' }, el('span', { class: 'bar-fill', style: { height: `${Math.max(d.value ? 3 : 0, ((d.value ?? 0) / max) * 100)}%`, background: d.color } },
        showValues && d.value ? el('span', { class: `bar-value ${d.value / max < 0.2 ? 'above' : ''}` }, format(d.value)) : null)),
      el('span', { class: 'bar-label' }, days.length <= 7 ? weekdayLetter(d.key) : (days.length - 1 - i) % 7 === 0 ? String(Number(d.key.slice(8))) : ''))));
}

/** A qué hora se durmió cada noche. nights: [{ key, sleep, ok }]. */
export function nightsChart(nights, selected, onPick) {
  const from = 21.5 * 60 - 1440;
  const to = 10 * 60;
  const pos = (at, key) => {
    const minutes = minutesOf(at) - (at.slice(0, 10) < key ? 1440 : 0);
    return Math.min(100, Math.max(0, ((minutes - from) / (to - from)) * 100));
  };
  const tick = (minutes) => `${((minutes - from) / (to - from)) * 100}%`;
  return el('div', { class: 'nights' },
    el('div', { class: 'night-ticks', 'aria-hidden': 'true' }, [[-60, '23 h'], [120, '2 h'], [300, '5 h'], [480, '8 h']].map(([m, text]) => el('span', { style: { left: tick(m) } }, text))),
    nights.map(({ key, sleep, ok, name }) => el('button', { type: 'button', class: 'night', 'aria-pressed': String(key === selected), 'aria-label': `${name}: ${sleep ? hm(sleep.minutes) : 'sin datos'}`, disabled: !sleep, onclick: () => onPick(key) },
      el('span', { class: 'night-day' }, nights.length <= 7 ? weekdayLetter(key) : String(Number(key.slice(8)))),
      el('span', { class: 'night-track' }, sleep && el('span', { class: ok ? 'ok' : '', style: { left: `${pos(sleep.start, key)}%`, width: `${pos(sleep.end, key) - pos(sleep.start, key)}%` } })),
      el('strong', { class: ok || !sleep ? '' : 'text-out' }, sleep ? hm(sleep.minutes) : '–'))));
}

/** Curva del peso. weights: del más viejo al más nuevo. */
export function weightChart(weights, from, to) {
  const width = 300;
  const span = Math.max(1, new Date(to) - new Date(from));
  const values = weights.map((w) => w.kg);
  let min = Math.floor(Math.min(...values) * 2 - 0.4) / 2;
  let max = Math.ceil(Math.max(...values) * 2 + 0.4) / 2;
  if (max - min < 1) [min, max] = [min - 0.5, max + 0.5];
  const x = (at) => 4 + ((new Date(at) - new Date(from)) / span) * (width - 10);
  const y = (kg) => 150 - ((kg - min) / (max - min)) * 136;
  const step = max - min > 4 ? 2 : max - min > 2 ? 1 : 0.5;
  const lines = [];
  for (let kg = Math.ceil(min / step) * step; kg <= max + 0.001; kg += step) lines.push(kg);
  const months = [];
  for (const date = new Date(new Date(from).getFullYear(), new Date(from).getMonth() + 1, 1); date <= new Date(to); date.setMonth(date.getMonth() + 1)) {
    months.push([x(`${dayKey(date)}T00:00`), MONTHS[date.getMonth()].slice(0, 3)]);
  }
  const shown = months.filter((_, i) => months.length <= 6 || i % 2 === 0);
  const last = weights.at(-1);
  return svg('svg', { viewBox: '0 0 340 176', class: 'chart', role: 'img', 'aria-label': `De ${dec(values[0])} a ${dec(values.at(-1))} kg` },
    lines.map((kg) => [svg('line', { x1: 0, x2: width, y1: y(kg), y2: y(kg), class: 'grid-line' }), svg('text', { x: 338, y: y(kg) + 4, 'text-anchor': 'end' }, Number.isInteger(kg) ? String(kg) : dec(kg))]),
    shown.map(([mx, name]) => mx < width - 14 && svg('text', { x: mx, y: 172 }, name.charAt(0).toUpperCase() + name.slice(1))),
    svg('polyline', { points: weights.map((w) => `${x(w.at).toFixed(1)},${y(w.kg).toFixed(1)}`).join(' '), class: 'line' }),
    svg('circle', { cx: x(last.at), cy: y(last.kg), r: 5.5, fill: 'var(--accent-text)' }));
}

export function heartChart(hr, average, top = Math.max(...hr)) {
  const [min, max] = [Math.min(...hr) - 8, Math.max(...hr) + 4];
  const points = hr.map((beat, i) => `${((i / (hr.length - 1)) * 340).toFixed(1)},${(74 - ((beat - min) / (max - min)) * 66).toFixed(1)}`).join(' ');
  return svg('svg', { viewBox: '0 0 340 78', class: 'chart', role: 'img', 'aria-label': `Pulsaciones: promedio ${average}, máxima ${top}` },
    svg('polygon', { points: `0,78 ${points} 340,78`, class: 'heart-area' }), svg('polyline', { points, class: 'heart-line' }));
}

/** real: el recorrido de verdad, que no tiene por qué cerrar ni pasar por el mapa inventado. */
export function routeMap(route, { small = false, real = false } = {}) {
  const points = route.map((p) => p.join(',')).join(' ');
  const [sx, sy] = route[0];
  return svg('svg', { viewBox: small ? '4 0 92 60' : '0 0 100 60', class: small ? 'route small' : 'route', 'aria-hidden': small ? 'true' : null, role: small ? null : 'img', 'aria-label': small ? null : real ? 'Recorrido' : 'Recorrido de ejemplo' },
    !small && !real && [svg('path', { d: 'M-2 14L102 22M-2 34L102 41M-2 52L102 58M18 -2L12 62M41 -2L36 62M66 -2L62 62M88 -2L85 62', class: 'streets' }), svg('path', { d: 'M43 25l17 1.500-1.500 11.500-17-1.500z', class: 'park' })],
    svg(real ? 'polyline' : 'polygon', { points, class: 'route-line' }), svg('circle', { cx: sx, cy: sy, r: small ? 4.5 : 2.2, class: 'route-start' }));
}
export const monthName = (key) => `${MONTHS[dateOf(key).getMonth()].charAt(0).toUpperCase()}${MONTHS[dateOf(key).getMonth()].slice(1)}`;
