// Los factores del puntaje del sueño, con el rango ideal que da Garmin (diseño "Con el rango ideal").
import { STAGES } from '../charts.js';
import { el } from '../dom.js';
import { hm, num, plural } from '../health.js';

const WORDS = { great: 'Excelente', good: 'Bueno', fair: 'Regular', poor: 'Malo' };
const NAMES = { duration: 'Duración', stress: 'Estrés', deep: 'Profundo', light: 'Liviano', rem: 'REM', awake: 'Despierta' };
const percent = (n) => `${Math.round(Math.min(1, Math.max(0, n)) * 1000) / 10}%`;

function idealText([from, to], say) {
  if (!from) return `Ideal: hasta ${say(to)}`;
  return from === to ? `Ideal: ${say(from)}` : `Ideal: ${say(from)} a ${say(to)}`;
}

function factorRow({ type, value, level, ideal, times }) {
  const awake = type === 'awake';
  // Garmin mide cuántas veces te despertaste, no cuánto tiempo: el rango va en veces.
  const at = awake ? times : value;
  const top = type === 'stress' ? 100 : ideal && Math.max(awake ? 5 : 0, ideal[1] * 1.45, at * 1.08);
  const note = awake ? times != null && (times ? `Te despertaste ${plural(times, 'vez', 'veces')}` : 'No te despertaste') : ideal && idealText(ideal, type === 'stress' ? num : hm);
  return el('div', { class: `factor ${level ?? ''}` },
    el('div', { class: 'factor-top' }, el('span', {}, STAGES[type] && el('i', { style: { background: STAGES[type][1] } }), NAMES[type]), el('strong', {}, type === 'stress' ? num(value) : hm(value))),
    ideal && at != null && el('span', { class: 'range', 'aria-hidden': 'true' },
      el('i', { class: 'range-ideal', style: { left: percent(ideal[0] / top), width: percent((ideal[1] - ideal[0]) / top) } }), el('i', { class: 'range-now', style: { left: percent(at / top) } })),
    (level || note) && el('div', { class: 'factor-note' }, level && el('b', {}, WORDS[level]), note && el('span', {}, note)));
}

/** La tarjeta de los factores, o null si Garmin no los mandó. */
export function factorsCard({ score, factors }) {
  if (!score || !factors) return null;
  return el('section', { class: 'card pad factors' }, el('h2', {}, `Por qué te dio ${score}`),
    factors.some((f) => f.ideal) && el('div', { class: 'factor-key' }, el('span', {}, el('i', { class: 'key-ideal' }), 'Rango ideal'), el('span', {}, el('i', { class: 'key-now' }), 'Tu noche')),
    factors.map(factorRow));
}
