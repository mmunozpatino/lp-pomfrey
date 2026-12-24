// Hoy, y cualquier otro día: las mismas tarjetas, y en los días anteriores también su línea de tiempo.
import { store } from '../app-store.js';
import { profileSheet } from './goals.js';
import { connectCard } from './sources.js';
import { health } from '../health-sync.js';
import { garmin } from '../garmin-sync.js';
import { BODY } from './home-items.js';
import { homeItems } from './home.js';
import { workoutSheet } from './workout.js';
import { back, el, empty, go, icon, pageHead, roundButton } from '../dom.js';
import { STAGES, sleepChart, stageTotals } from '../charts.js';
import { WORKOUT_TYPES, addDays, dayName, dec, hasData, hm, mealKcal, metCount, num, pace, relativeDay, sleepScoreLevel, timeOf, timeline, weightChange, workoutName } from '../health.js';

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

/** El puntaje de Garmin, arriba a la derecha, con el color de qué tan bueno es. */
export function sleepScore(score, { word = false } = {}) {
  const { level, text } = sleepScoreLevel(score);
  return el('span', { class: `score ${level}`, role: 'img', 'aria-label': `Puntaje del sueño: ${score} de 100, ${text.toLowerCase()}` }, el('b', {}, String(score)), word && el('span', {}, text));
}

export function sleepCard(sleep, status, { title = 'Sueño de anoche', onclick } = {}) {
  const totals = stageTotals(sleep);
  const pill = el('span', { class: `pill ${status.state === 'ok' ? 'ok' : 'out'}` }, status.text);
  const inside = [
    el('span', { class: `sleep-top ${sleep.score ? 'with-score' : ''}` },
      el('span', {}, el('span', { class: 'label' }, title), el('strong', { class: 'big' }, hm(sleep.minutes)), sleep.score && pill),
      sleep.score ? sleepScore(sleep.score, { word: !onclick }) : pill),
    sleepChart(sleep),
    el('span', { class: 'chart-ends' }, el('span', {}, timeOf(sleep.start)), el('span', {}, timeOf(sleep.end))),
    el('span', { class: 'legend' }, ['awake', 'rem', 'light', 'deep', 'asleep'].filter((type) => (type === 'asleep' ? totals.asleep : !totals.asleep || totals[type])).map((type) => el('span', {}, el('i', { style: { background: STAGES[type][1] } }), onclick || sleep.factors ? STAGES[type][0] : [STAGES[type][0], el('b', {}, hm(totals[type]))]))),
    !onclick && sleep.score && el('span', { class: 'sub' }, 'El puntaje es de Garmin y va de 0 a 100.'),
    sleep.loose && el('span', { class: 'sub' }, 'Cuánto hubo de cada etapa. Garmin no dice a qué hora fue cada una.'),
  ];
  return onclick ? el('button', { type: 'button', class: 'card sleep-card', onclick }, inside) : el('section', { class: 'card sleep-card detailed' }, inside);
}

/** Lo que solo da Garmin, en el detalle de un día. */
function bodyCard(body) {
  const items = body && Object.values(BODY).filter(([, , , raw]) => raw(body)).map(([value, label, note]) => [value(body), label, note(body)]);
  if (!items?.length) return null;
  return el('section', { class: 'card pad' }, el('h2', {}, 'Cómo estuvo tu cuerpo'), el('div', { class: 'body-grid' }, items.map(([value, label, note]) => el('div', {}, el('strong', {}, value), el('b', {}, label), note && el('span', {}, note)))), el('p', { class: 'hint' }, store.demo ? 'Datos de prueba.' : 'De Garmin Connect.'));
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

export const today = {
  draw() {
    const key = store.today();
    const day = store.day(key);
    const status = store.status(key);
    const met = metCount(status);
    const last = store.lastWorkout();
    const anything = hasData(day) || last;
    const first = store.tracksFood ? 'una comida' : 'un ejercicio';
    return el('div', { class: 'stack' },
      el('header', { class: 'home-head' },
        el('div', {}, el('h1', {}, dayName(key)), el('p', {}, store.demo && [el('i', { class: 'dot' }), 'Datos de prueba, '], el('b', {}, `${met} de ${store.goalCount} objetivos`))),
        roundButton('gear', 'Ajustes', () => go('settings'))),
      met === store.goalCount && el('div', { class: 'card discharge' }, icon('spark', 26), el('div', {}, el('strong', {}, 'Alta médica'), el('p', {}, 'Hoy cumpliste todos los objetivos.'))),
      !store.hasProfile && el('button', { type: 'button', class: 'card row-card', onclick: profileSheet }, icon('target'), el('span', { class: 'grow' }, el('strong', {}, 'Contame de vos'), el('span', {}, 'Edad, altura y cuánto te movés, para recomendarte objetivos')), icon('next', 20)),
      connectCard(),
      !anything && empty('Todavía no hay nada por acá', health.connected || garmin.connected ? `Cuando lleguen datos del reloj y la balanza, los vas a ver en esta pantalla. Mientras tanto, podés cargar ${first}.` : `Podés empezar cargando ${first}.`,
        el('button', { type: 'button', class: 'button primary', onclick: () => (store.tracksFood ? go('food') : workoutSheet()) }, `Cargar ${first}`)),
      anything && homeItems(key));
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
      pageHead(relativeDay(key, today), `${key === today || relativeDay(key, today) === 'Ayer' ? `${dayName(key, today)}, ` : ''}${metCount(status)} de ${store.goalCount}`,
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
