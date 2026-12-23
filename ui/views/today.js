// Hoy, y cualquier otro día: las mismas tarjetas, y en los días anteriores también su línea de tiempo.
import { store } from '../app-store.js';
import { profileSheet } from './goals.js';
import { connectCard } from './sources.js';
import { health } from '../health-sync.js';
import { garmin } from '../garmin-sync.js';
import { isRead } from '../source.js';
import { back, el, empty, go, icon, pageHead, roundButton } from '../dom.js';
import { STAGES, miniBars, routeMap, sleepChart, sparkline, stageTotals } from '../charts.js';
import { WORKOUT_TYPES, addDays, dayKcal, dayMove, dayName, dec, hasData, hm, lastDays, mealKcal, metCount, num, pace, plural, relativeDay, timeOf, timeline, trend, weekStart, weightChange, workoutName } from '../health.js';

export const stateClass = { ok: 'text-ok', open: 'text-low', miss: 'text-out', none: 'text-muted' };

export function workoutText(workout) {
  const parts = [`${num(workout.min)} min`];
  if (workout.km) parts.push(workout.type === 'bici' ? `a ${dec(workout.km / (workout.min / 60))} km/h` : `a ${pace(workout.min / workout.km)} por km`);
  return parts.join(', ');
}
export const workoutTitle = (workout) => {
  const type = WORKOUT_TYPES[workout.type];
  if (workout.name) return workout.km ? `${workout.name}, ${dec(workout.km)} km` : workout.name;
  return workout.km ? `${type.verb} ${dec(workout.km)} km` : type.verb;
};

function workoutCard(found, today) {
  const { key, workout, more } = found;
  const when = key === today ? 'Hoy' : relativeDay(key, today);
  return el('div', { class: 'stack-tight' },
    el('button', { type: 'button', class: 'card workout-card', onclick: () => go('workout', { id: workout.id }) },
      el('span', { class: 'badge' }, icon(workout.type, 24)),
      el('span', { class: 'grow' }, el('strong', {}, workoutTitle(workout)), el('span', {}, `${when} ${timeOf(workout.at)}, ${workoutText(workout)}`)),
      workout.route ? routeMap(workout.route, { small: true, real: isRead(workout) }) : icon('next', 20)),
    more > 0 && el('button', { type: 'button', class: 'link more', onclick: () => go('history', { tab: 'actividad' }) }, `+${more} más`));
}

export function sleepCard(sleep, status, { title = 'Sueño de anoche', onclick } = {}) {
  const totals = stageTotals(sleep);
  const inside = [
    el('span', { class: 'sleep-top' },
      el('span', {}, el('span', { class: 'label' }, title), el('strong', { class: 'big' }, hm(sleep.minutes)), sleep.score && el('span', { class: 'sub' }, `Puntaje de Garmin: ${sleep.score} de 100`)),
      el('span', { class: `pill ${status.state === 'ok' ? 'ok' : 'out'}` }, status.text)),
    sleepChart(sleep),
    el('span', { class: 'chart-ends' }, el('span', {}, timeOf(sleep.start)), el('span', {}, timeOf(sleep.end))),
    el('span', { class: 'legend' }, ['awake', 'rem', 'light', 'deep', 'asleep'].filter((type) => (type === 'asleep' ? totals.asleep : !totals.asleep || totals[type])).map((type) => el('span', {}, el('i', { style: { background: STAGES[type][1] } }), onclick ? STAGES[type][0] : [STAGES[type][0], el('b', {}, hm(totals[type]))]))),
    sleep.loose && el('span', { class: 'sub' }, 'Cuánto hubo de cada etapa. Garmin no dice a qué hora fue cada una.'),
  ];
  return onclick ? el('button', { type: 'button', class: 'card sleep-card', onclick }, inside) : el('section', { class: 'card sleep-card detailed' }, inside);
}

const stressWord = (n) => (n <= 25 ? 'muy bajo' : n <= 50 ? 'bajo' : n <= 75 ? 'medio' : 'alto');
/** Lo que solo da Garmin: Body Battery, estrés, pulsaciones en reposo… */
function bodyCard(body) {
  const items = body && [
    body.battery && [num(body.battery), 'Body Battery', body.charged && body.drained && `+${body.charged} y −${body.drained}`],
    body.stress && [num(body.stress), 'Estrés', stressWord(body.stress)],
    body.rest && [num(body.rest), 'Pulsaciones', 'en reposo'],
    body.hrv && [`${num(body.hrv)} ms`, 'Variabilidad', body.hrvStatus ?? 'del pulso'],
    body.spo2 && [`${num(body.spo2)} %`, 'Oxígeno', 'en sangre'],
    body.water && [`${dec(body.water / 1000)} l`, 'Agua', body.waterGoal && `de ${dec(body.waterGoal / 1000)} l`],
  ].filter(Boolean);
  if (!items?.length) return null;
  return el('section', { class: 'card pad' }, el('h2', {}, 'Cómo está tu cuerpo'), el('div', { class: 'body-grid' }, items.map(([value, label, note]) => el('div', {}, el('strong', {}, value), el('b', {}, label), note && el('span', {}, note)))), el('p', { class: 'hint' }, 'De Garmin Connect.'));
}

const tile = (label, value, status, chart, onclick) => el('button', { type: 'button', class: 'card tile', onclick },
  el('span', { class: 'label' }, label), el('strong', {}, value), el('span', { class: `tile-note ${status[0]}` }, status[1]), chart);

function tiles(key, day, status) {
  const by = Object.fromEntries(status.map((s) => [s.goal, s]));
  const week = lastDays(key, 7).map((k) => store.day(k));
  const weights = store.weights(366).filter((w) => w.at.slice(0, 10) <= key);
  const color = (s) => ({ ok: 'var(--ok)', open: 'var(--accent)', miss: 'var(--out)', none: 'var(--bar)' })[s.state];
  const note = (s) => [stateClass[s.state], s.text];
  const recent = weights.filter((w) => w.at.slice(0, 10) >= addDays(key, -30));
  return el('div', { class: 'tiles' },
    tile('Pasos', day.steps == null ? '–' : num(day.steps), note(by.steps), miniBars(week.map((d) => d.steps), by.steps.target, color(by.steps), 'Pasos de los últimos 7 días'), () => go('history', { tab: 'actividad' })),
    tile('Calorías', num(dayKcal(day)), note(by.kcal), miniBars(week.map(dayKcal), by.kcal.target, by.kcal.state === 'open' ? 'var(--low)' : color(by.kcal), 'Calorías de los últimos 7 días'), () => go('history', { tab: 'comida' })),
    tile('Ejercicio', `${num(dayMove(day))} min`, note(by.move), miniBars(week.map(dayMove), by.move.target, color(by.move), 'Ejercicio de los últimos 7 días'), () => go('history', { tab: 'actividad' })),
    tile('Peso', weights.length ? `${dec(weights[0].kg)} kg` : '–', ['text-muted', recent.length > 1 ? `${trend(recent.at(-1).kg, recent[0].kg)} en un mes` : weights.length ? relativeDay(weights[0].at.slice(0, 10), store.today()) : 'Sin datos'], sparkline(recent.map((w) => w.kg).reverse(), 'Peso del último mes'), () => go('history', { tab: 'peso' })));
}

/** Un renglón de la línea de tiempo. */
export function eventRow({ type, at, item }, today) {
  const row = (name, title, sub, value, onclick, cls) => el('button', { type: 'button', class: 'event', onclick },
    el('time', {}, timeOf(at)), el('span', { class: `event-icon ${cls}` }, icon(name, 19)),
    el('span', { class: 'grow' }, el('strong', {}, title), el('span', {}, sub)), el('b', {}, value));
  if (type === 'meal') return row('kcal', item.kind, item.title, `${num(mealKcal(item))} kcal`, () => go('meal', { id: item.id }), 'meal');
  if (type === 'workout') return row(item.type, workoutName(item), item.km ? `${dec(item.km)} km` : workoutText(item), `${num(item.min)} min`, () => go('workout', { id: item.id }), 'workout');
  if (type === 'sleep') return row('sleep', 'Te despertaste', `Te dormiste a las ${timeOf(item.start)}`, hm(item.minutes), () => go('history', { tab: 'sueno', night: at.slice(0, 10) }), 'sleep');
  const previous = store.weights().find((w) => w.at < item.at) ?? null;
  return row('weight', 'Peso', weightChange(item, previous, today), `${dec(item.kg)} kg`, () => go('history', { tab: 'peso' }), 'weight');
}
export const eventList = (day, today) => el('div', { class: 'events' }, timeline(day).map((event) => eventRow(event, today)));

function strengthNote() {
  const { strength } = store.goals();
  if (!strength) return null;
  const today = store.today();
  let done = 0;
  for (let key = weekStart(today); key <= today; key = addDays(key, 1)) if (store.day(key).workouts.some((w) => w.type === 'fuerza')) done += 1;
  return el('div', { class: 'card row-card' }, icon('strength'), el('span', { class: 'grow' }, el('strong', {}, 'Fuerza esta semana')), el('b', { class: done >= strength ? 'text-ok' : 'text-low' }, `${done} de ${plural(strength, 'día', 'días')}`));
}

export const today = {
  draw() {
    const key = store.today();
    const day = store.day(key);
    const status = store.status(key);
    const met = metCount(status);
    const last = store.lastWorkout();
    const anything = hasData(day) || last;
    return el('div', { class: 'stack' },
      el('header', { class: 'home-head' },
        el('div', {}, el('h1', {}, dayName(key)), el('p', {}, store.demo && [el('i', { class: 'dot' }), 'Datos de prueba, '], el('b', {}, `${met} de 4 objetivos`))),
        roundButton('gear', 'Ajustes', () => go('settings'))),
      met === 4 && el('div', { class: 'card discharge' }, icon('spark', 26), el('div', {}, el('strong', {}, 'Alta médica'), el('p', {}, 'Hoy cumpliste los cuatro objetivos.'))),
      !store.hasProfile && el('button', { type: 'button', class: 'card row-card', onclick: profileSheet }, icon('target'), el('span', { class: 'grow' }, el('strong', {}, 'Contame de vos'), el('span', {}, 'Edad, altura y cuánto te movés, para recomendarte objetivos')), icon('next', 20)),
      connectCard(),
      !anything && empty('Todavía no hay nada por acá', health.connected || garmin.connected ? 'Cuando lleguen datos del reloj y la balanza, los vas a ver en esta pantalla. Mientras tanto, podés cargar una comida.' : 'Podés empezar cargando una comida.',
        el('button', { type: 'button', class: 'button primary', onclick: () => go('food') }, 'Cargar una comida')),
      last && workoutCard(last, key),
      day.sleep ? sleepCard(day.sleep, status[1], { onclick: () => go('history', { tab: 'sueno' }) })
        : anything && el('div', { class: 'card row-card' }, icon('sleep'), el('span', { class: 'grow' }, el('strong', {}, 'Sueño de anoche'), el('span', {}, 'Todavía no llegó'))),
      anything && tiles(key, day, status),
      bodyCard(day.body),
      strengthNote());
  },
};

export const day = {
  tab: 'history',
  draw({ key }) {
    if (!key) return el('div');
    const data = store.day(key);
    const status = store.status(key);
    const today = store.today();
    const move = (n) => () => go('day', { key: addDays(key, n) });
    return el('div', { class: 'stack' },
      pageHead(relativeDay(key, today), `${key === today || relativeDay(key, today) === 'Ayer' ? `${dayName(key, today)}, ` : ''}${metCount(status)} de 4`,
        roundButton('back', 'Día anterior', move(-1), key <= store.firstDay() ? 'invisible' : 'small'), roundButton('next', 'Día siguiente', move(1), key >= today ? 'invisible' : 'small')),
      hasData(data) || data.weights.length ? [
        data.sleep && sleepCard(data.sleep, status[1], { title: 'Sueño', onclick: () => go('history', { tab: 'sueno', night: key }) }),
        goalRows(status),
        bodyCard(data.body),
        el('h2', {}, 'Cómo fue el día'), eventList(data, today),
      ] : empty('Sin datos este día', 'No hay nada anotado.', el('button', { type: 'button', class: 'button', onclick: () => back() }, 'Volver')));
  },
};

const GOAL_NAMES = { steps: 'Pasos', sleep: 'Sueño', move: 'Ejercicio', kcal: 'Calorías' };
export function goalRows(status) {
  const value = (s) => (s.value == null ? '–' : s.goal === 'sleep' ? hm(s.value) : s.goal === 'move' ? `${num(s.value)} min` : num(s.value));
  return el('div', { class: 'card list' }, status.map((s) => el('div', { class: 'list-row' }, icon(s.goal),
    el('span', { class: 'grow' }, el('strong', {}, GOAL_NAMES[s.goal]), el('span', { class: stateClass[s.state] }, s.text)), el('b', {}, value(s)))));
}
