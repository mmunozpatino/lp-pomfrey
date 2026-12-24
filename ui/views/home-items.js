// Los datos que se pueden poner en Hoy, cada uno en sus tres tamaños y estilos. Hoy y su modo de edición dibujan con lo mismo.
import { store } from '../app-store.js';
import { el, go, icon } from '../dom.js';
import { miniBars, progressRing, routeMap, sparkline } from '../charts.js';
import { HOME_ITEMS, STYLES } from '../home.js';
import { isRead } from '../source.js';
import { addDays, dayKcal, dayMove, dec, goalText, hm, lastDays, num, relativeDay, timeOf, trend, usualRange, weekStart, weekdayLetter, workoutName } from '../health.js';
import { sleepCard, sleepScore, workoutText, workoutTitle } from './today.js';

const TONES = { ok: 'text-ok', open: 'text-low', miss: 'text-out', none: 'text-muted' };
const PILLS = { ok: 'ok', open: 'low', miss: 'out' };
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const history = (tab) => () => go('history', { tab });

const stressWord = (n) => (n <= 25 ? 'muy bajo' : n <= 50 ? 'bajo' : n <= 75 ? 'medio' : 'alto');
/** Lo que solo da Garmin: [valor, cómo se llama, aclaración]. */
export const BODY = {
  battery: [(b) => num(b.battery), 'Body Battery', (b) => (b.charged && b.drained ? `+${b.charged} y −${b.drained}` : ''), (b) => b.battery],
  estres: [(b) => num(b.stress), 'Estrés', (b) => stressWord(b.stress), (b) => b.stress],
  reposo: [(b) => num(b.rest), 'Pulsaciones', () => 'en reposo', (b) => b.rest],
  variabilidad: [(b) => `${num(b.hrv)} ms`, 'Variabilidad', (b) => b.hrvStatus ?? 'del pulso', (b) => b.hrv],
  oxigeno: [(b) => `${num(b.spo2)} %`, 'Oxígeno', () => 'en sangre', (b) => b.spo2],
  agua: [(b) => `${dec(b.water / 1000)} l`, 'Agua', (b) => (b.waterGoal ? `de ${dec(b.waterGoal / 1000)} l` : ''), (b) => b.water],
};

/**
 * Lo que hay para mostrar: { label, value, note, sub, state, tiny, chart(shape, texto), ring, usual, unit, open, has }. usual: lo habitual de la persona
 * (`usualRange`), en lo que no se mide contra un objetivo. unit: la unidad, si `value` no la trae. ring: { share, percent, color },
 * cuánto va del objetivo, solo en lo que tiene uno (o un máximo). sub: de cuánto es el objetivo. has: si vale la pena verlo (lo que
 * solo da el reloj no se muestra si no llegó nada en la semana).
 */
const READ = {
  goal(id, key) {
    const [goal, valueOf, tab, short] = { pasos: ['steps', (d) => d.steps, 'actividad'], calorias: ['kcal', dayKcal, 'comida'], ejercicio: ['move', dayMove, 'actividad', 'Ejercicio'], sueno: ['sleep', (d) => d.sleep?.minutes ?? null, 'sueno'] }[id];
    const status = store.status(key).find((s) => s.goal === goal);
    const color = goal === 'kcal' && status.state === 'open' ? 'var(--low)' : { ok: 'var(--ok)', open: 'var(--accent)', miss: 'var(--out)', none: 'var(--bar)' }[status.state];
    const text = (v) => (goal === 'move' ? `${num(v)} min` : goalText(goal, v));
    const late = goal === 'sleep' && status.value == null;
    return {
      label: short ?? HOME_ITEMS[id], value: status.value == null ? '–' : text(status.value), note: late ? 'Todavía no llegó' : status.text, state: status.state,
      tiny: goal === 'sleep' ? lower(late ? 'Todavía no llegó' : status.text) : `de ${text(status.target)}`, open: history(tab), has: true,
      sub: `de ${text(status.target)}`, ring: ringOf(status.value, status.target, color), score: goal === 'sleep' ? store.day(key).sleep?.score : null,
      unit: goal === 'kcal' ? 'kcal' : null, usual: goal === 'sleep' ? usualRange(before(key).map(valueOf), status.value) : null,
      chart: (shape, label) => miniBars(week(key).map(valueOf), status.target, color, label, shape),
    };
  },
  body(id, key) {
    const [show, label, note, raw] = BODY[id];
    const days = week(key).map((d) => (d.body && raw(d.body)) || null);
    const { body } = store.day(key);
    const now = days.at(-1);
    const goal = id === 'agua' && now ? body.waterGoal : 0;
    // Si hoy todavía no llegó, el círculo va vacío: el objetivo es el del último día con datos.
    const target = id === 'agua' ? week(key).findLast((d) => d.body?.waterGoal)?.body.waterGoal : 0;
    const extra = now ? note(body) : 'sin datos hoy';
    const known = days.filter((v) => v != null);
    return {
      label, value: now ? show(body) : '–', tiny: extra, has: known.length > 0,
      state: goal ? (now >= goal ? 'ok' : 'open') : 'none',
      note: goal ? (now >= goal ? 'Cumplido' : `Faltan ${dec((goal - now) / 1000)} l`) : extra.charAt(0).toUpperCase() + extra.slice(1),
      sub: target ? `de ${dec(target / 1000)} l` : null,
      ring: target ? ringOf(now, target, goal && now >= goal ? 'var(--ok)' : 'var(--accent)') : id === 'battery' ? { ...ringOf(now, 100, 'var(--accent)'), percent: '' } : null,
      unit: id === 'reposo' ? 'ppm' : null, usual: id === 'agua' ? null : usualRange(before(key).map((d) => (d.body && raw(d.body)) || null), now),
      ends: id !== 'agua' && ['Hace una semana', 'Hoy'],
      chart: (shape, text) => (id === 'agua' ? miniBars(days, goal, goal && now >= goal ? 'var(--ok)' : 'var(--accent)', text, shape) : sparkline(known, text, shape)),
    };
  },
  peso(id, key) {
    const weights = store.weights(366).filter((w) => w.at.slice(0, 10) <= key);
    const recent = weights.filter((w) => w.at.slice(0, 10) >= addDays(key, -30));
    const when = weights.length ? relativeDay(weights[0].at.slice(0, 10), store.today()) : 'Sin datos';
    const change = recent.length > 1 && trend(recent.at(-1).kg, recent[0].kg);
    return { label: 'Peso', value: weights.length ? `${dec(weights[0].kg)} kg` : '–', note: change ? `${change} en un mes` : when, tiny: lower(change ? change.replace(' kg', '') : when), state: 'none', open: history('peso'), has: true,
      usual: usualRange(weights.slice(1).filter((w) => w.at.slice(0, 10) >= addDays(key, -90)).map((w) => w.kg), weights[0]?.kg, 5),
      ends: ['Hace un mes', 'Hoy'], chart: (shape, text) => sparkline(recent.map((w) => w.kg).reverse(), text, shape) };
  },
  fuerza(id, key) {
    const target = store.goals(key).strength;
    const hit = (d) => (d.workouts.some((w) => w.type === 'fuerza') ? 1 : 0);
    let done = 0;
    for (let k = weekStart(key); k <= key; k = addDays(k, 1)) done += hit(store.day(k));
    const ok = target && done >= target;
    return { label: 'Fuerza', value: target ? `${done} de ${target} ${target === 1 ? 'día' : 'días'}` : `${done} ${done === 1 ? 'día' : 'días'}`, small: target ? `${done} de ${target}` : String(done), tiny: 'esta semana',
      note: ok ? 'Cumplido' : target ? `${target - done === 1 ? 'Falta' : 'Faltan'} ${target - done}` : 'Esta semana', state: ok ? 'ok' : target ? 'open' : 'none', open: history('actividad'), has: true,
      sub: target ? 'esta semana' : null, ring: target ? ringOf(done, target, ok ? 'var(--ok)' : 'var(--accent)') : null,
      chart: (shape, text) => miniBars(week(key).map(hit), 0, ok ? 'var(--ok)' : 'var(--accent)', text, shape) };
  },
  ultimo() {
    const last = store.lastWorkout();
    if (!last) return { label: 'Último ejercicio', value: '–', note: 'Todavía no hay', tiny: 'todavía no hay', state: 'none', chart: (shape, text) => sparkline([], text, shape), has: false };
    const { workout } = last;
    const measure = (w) => (workout.km ? w.km ?? 0 : w.min);
    const same = [];
    for (let k = last.key, i = 0; i < 60 && same.length < 7; i += 1, k = addDays(k, -1)) same.unshift(...store.day(k).workouts.filter((w) => w.type === workout.type));
    const when = relativeDay(last.key, store.today());
    return { label: 'Último ejercicio', short: workoutName(workout), value: workout.km ? `${dec(workout.km)} km` : `${num(workout.min)} min`, note: `${workoutName(workout)}, ${lower(when)}`, tiny: lower(when), state: 'none', last, open: () => go('workout', { id: workout.id }), has: true,
      chart: (shape, text) => miniBars([...Array(Math.max(0, 7 - same.length)).fill(null), ...same.slice(-7).map(measure)], 0, 'var(--accent)', text, shape) };
  },
};
const ringOf = (value, target, color) => ({ share: (value ?? 0) / target, percent: value == null ? '' : `${Math.floor((value / target) * 100)} %`, color });
/** Los 30 días anteriores: con ellos se sabe qué es lo habitual. */
const before = (key) => lastDays(addDays(key, -1), 30).map((k) => store.day(k));
const week = (key) => lastDays(key, 7).map((k) => store.day(k));
const readerOf = (id) => (id in BODY ? 'body' : READ[id] ? id : 'goal');
export const homeItem = (id, key) => READ[readerOf(id)](id, key);

/** Los estilos que tiene un dato en ese tamaño, con su nombre: [[estilo, nombre]]. Sin objetivo no hay círculo. */
export function stylesFor(id, size, key) {
  if (size === 'small') return [];
  const chart = size === 'big' && id === 'ultimo' ? 'Detalle' : size === 'big' && id === 'sueno' ? 'Etapas' : homeItem(id, key).ends ? 'Curva' : STYLES.bars;
  return [['bars', chart], ['number', STYLES.number], ...(homeItem(id, key).ring ? [['ring', STYLES.ring]] : [])];
}

const box = (cls, open, ...children) => (open ? el('button', { type: 'button', class: cls, onclick: open }, children) : el('div', { class: cls }, children));

function workoutCard({ last, open }, key, editing) {
  if (!last) return box('card row-card', open, icon('move'), el('span', { class: 'grow' }, el('strong', {}, 'Último ejercicio'), el('span', {}, 'Todavía no hay')));
  const { workout, more } = last;
  const when = last.key === key ? 'Hoy' : relativeDay(last.key, key);
  const card = box('card workout-card', open,
    el('span', { class: 'badge' }, icon(workout.type, 24)),
    el('span', { class: 'grow' }, el('strong', {}, workoutTitle(workout)), el('span', {}, `${when} ${timeOf(workout.at)}, ${workoutText(workout)}`)),
    !editing && (workout.route ? routeMap(workout.route, { small: true, real: isRead(workout) }) : icon('next', 20)));
  if (editing || !more) return card;
  return el('div', { class: 'stack-tight' }, card, el('button', { type: 'button', class: 'link more', onclick: history('actividad') }, `+${more} más`));
}

const noteOf = (item) => item.note && el('span', { class: `tile-note ${TONES[item.state]}` }, item.note);

const USUAL = { in: 'En tu rango', over: 'Sobre lo habitual', under: 'Bajo lo habitual' };

/** El número grande y su unidad chica: "7 h 10" se lee 7 h 10 min; de "1 de 2 días", solo el 1 va grande. */
function figure(item) {
  const text = `${item.value}${item.unit && item.value !== '–' ? ` ${item.unit}` : ''}${/^\d+ h \d+$/.test(item.value) ? ' min' : ''}`;
  if (!/\d/.test(text)) return el('strong', {}, text);
  const parts = / de /.test(text) ? [text.slice(0, text.indexOf(' ')), text.slice(text.indexOf(' ') + 1)] : text.split(' ');
  return el('strong', {}, parts.flatMap((part, i) => [i > 0 && ' ', /^[\d.,]+$/.test(part) ? part : el('small', {}, part)]));
}

/** La barra: hasta dónde llegó del objetivo (la rayita), o dónde cae hoy dentro de lo habitual (lo violeta). */
const percent = (share) => `${(Math.min(1, Math.max(0, share)) * 100).toFixed(1)}%`;
const goalBar = ({ share, color }) => el('span', { class: 'range', 'aria-hidden': 'true' },
  share > 0 && el('i', { class: 'range-done', style: { width: percent(share * 0.84), background: color } }), el('i', { class: 'range-goal' }));
const usualBar = ({ from, to, at }) => el('span', { class: 'range', 'aria-hidden': 'true' },
  el('i', { class: 'range-usual', style: { left: percent(from), width: percent(to - from) } }), at != null && el('i', { class: 'range-now', style: { left: percent(at) } }));

/** Solo el número, bien grande, y una barra que dice si es lo de siempre o cuánto falta (diseño "Tu rango"). */
function numberCard(item, shape, open) {
  const { usual } = item;
  const goal = !usual && item.sub && item.ring;
  const word = usual?.state && el('span', { class: 'tile-note' }, USUAL[usual.state]);
  return box(`card number-card is-${shape}`, open,
    el('span', { class: 'card-top' }, el('span', { class: 'label' }, item.label), item.score && sleepScore(item.score)),
    figure(item), usual ? usualBar(usual) : goal && goalBar(item.ring),
    // El sueño tiene rango y objetivo: donde entra, se dicen los dos.
    word ? el('span', { class: 'range-words' }, word, item.sub && shape !== 'square' && noteOf(item)) : noteOf(item));
}

/** El círculo con lo de hoy. En un cuadrado, la aclaración va abajo; en los otros, al costado. */
function ringCard(item, shape, open) {
  const { share, percent, color } = item.ring;
  const ring = progressRing(share, item.small ?? item.value, percent, color, [`${item.label}: ${item.value}`, item.sub, percent].filter(Boolean).join(', '));
  if (shape === 'square') return box('card ring-card is-square', open, el('span', { class: 'card-top' }, el('span', { class: 'label' }, item.label), item.score && sleepScore(item.score)), ring, noteOf(item));
  return box(`card ring-card is-${shape}`, open, ring, el('span', { class: 'grow' }, el('strong', {}, item.label), item.sub && el('span', { class: 'sub' }, item.sub), noteOf(item)), item.score && sleepScore(item.score));
}

/** Un dato dibujado. shape: 'big', 'square', 'wide' (cuadrado estirado) o 'small'. Con `pick`, tocarlo hace eso (al editar). */
export function drawItem({ id, style }, shape, key, pick = null) {
  const item = homeItem(id, key);
  const open = pick ?? item.open;
  const label = `${HOME_ITEMS[id]} de los últimos ${id === 'peso' ? '30 días' : '7 días'}`;
  if (shape === 'small') return box('cell', open, el('strong', {}, item.small ?? item.value), el('b', {}, item.short ?? item.label), item.tiny && el('span', {}, item.tiny));
  if (style === 'number') return numberCard(item, shape, open);
  if (style === 'ring' && item.ring) return ringCard(item, shape, open);
  if (shape === 'big' && id === 'ultimo') return workoutCard({ ...item, open }, key, Boolean(pick));
  if (shape === 'big' && id === 'sueno') {
    const { sleep } = store.day(key);
    return sleep ? sleepCard(sleep, store.status(key).find((s) => s.goal === 'sleep'), { onclick: open })
      : box('card row-card', open, icon('sleep'), el('span', { class: 'grow' }, el('strong', {}, 'Sueño de anoche'), el('span', {}, 'Todavía no llegó')));
  }
  if (shape === 'big') {
    return box('card big-card', open,
      el('span', { class: 'sleep-top' }, el('span', {}, el('span', { class: 'label' }, item.label), el('strong', { class: 'big' }, item.value)), item.note && el('span', { class: `pill ${PILLS[item.state] ?? ''}` }, item.note)),
      item.chart('big', label),
      item.ends ? el('span', { class: 'chart-ends' }, item.ends.map((text) => el('span', {}, text)))
        : el('span', { class: 'week-ends' }, lastDays(key, 7).map((k) => el('span', {}, k === key ? 'Hoy' : weekdayLetter(k)))));
  }
  return box('card tile', open, el('span', { class: 'card-top' }, el('span', { class: 'label' }, item.label), item.score && sleepScore(item.score)), el('strong', {}, item.value), el('span', { class: `tile-note ${TONES[item.state]}` }, item.note), item.chart(shape, label));
}
