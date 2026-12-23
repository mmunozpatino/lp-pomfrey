import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrivals, daysOf, mergeDays, readPlan, routeOf } from '../ui/health-connect.js';
import { addDays, daysBetween, hrZones } from '../ui/health.js';
import { createStore } from '../ui/store.js';

const ms = (at) => new Date(at).getTime();
const raw = (patch) => ({ steps: [], sleep: [], workouts: [], weights: [], fat: [], lean: [], bone: [], ...patch });
const night = (id, app, start, end, stages = []) => ({ id, app, start, end, startMs: ms(start), endMs: ms(end), stages: stages.map(([t, a, b]) => [t, ms(a), ms(b)]) });
const session = (id, app, at, min, patch = {}) => ({ id, app, type: 56, at, startMs: ms(at), endMs: ms(at) + min * 60000, auto: false, ...patch });
const measure = (app, at, value) => ({ id: `${app}-${at}`, app, at, ms: ms(at), value });
const DAY = '2026-12-23';
const day = (patch) => daysOf(raw(patch), DAY, DAY)[DAY];

test('la noche va al día de despertarse y descuenta lo despierta', () => {
  const { sleep } = day({ sleep: [night('a', 'reloj', '2026-12-22T23:30', '2026-12-23T07:00', [
    [4, '2026-12-22T23:30', '2026-12-23T01:00'], [5, '2026-12-23T01:00', '2026-12-23T02:00'], [1, '2026-12-23T02:00', '2026-12-23T02:10'], [6, '2026-12-23T02:10', '2026-12-23T07:00']])] });
  assert.deepEqual(sleep, { start: '2026-12-22T23:30', end: '2026-12-23T07:00', minutes: 440, app: 'reloj', stages: [['light', 90], ['deep', 60], ['awake', 10], ['rem', 290]] });
});

test('sin etapas, todo es dormido', () => {
  assert.deepEqual(day({ sleep: [night('a', 'x', '2026-12-23T00:00', '2026-12-23T07:00')] }).sleep.stages, [['asleep', 420]]);
});

test('el sueño repetido por otra app no se suma, la siesta tampoco, y la noche partida se une', () => {
  const stages = [[4, '2026-12-23T00:00', '2026-12-23T04:00']];
  const { sleep } = day({ sleep: [
    night('cel', 'celular', '2026-12-22T23:00', '2026-12-23T07:30'),
    night('a', 'reloj', '2026-12-23T00:00', '2026-12-23T04:00', stages), night('b', 'reloj', '2026-12-23T04:30', '2026-12-23T07:00'),
    night('siesta', 'reloj', '2026-12-23T15:00', '2026-12-23T16:00')] });
  // El del celular es más largo, pero el del reloj trae las etapas.
  assert.equal(sleep.app, 'reloj');
  assert.equal(sleep.minutes, 390);
  assert.equal(sleep.end, '2026-12-23T07:00');
  assert.deepEqual(sleep.stages, [['light', 240], ['awake', 30], ['asleep', 150]]);
});

test('segundos sueltos: las etapas suman justo', () => {
  const start = ms('2026-12-23T00:00');
  const s = { id: 'a', app: 'r', start: '2026-12-23T00:00', end: '2026-12-23T01:00', startMs: start, endMs: start + 3600000, stages: Array.from({ length: 120 }, (_, i) => [i % 2 ? 4 : 5, start + i * 30000, start + (i + 1) * 30000]) };
  const { sleep } = day({ sleep: [s] });
  assert.equal(sleep.minutes, 60);
  assert.equal(sleep.stages.reduce((sum, [, m]) => sum + m, 0), 60);
});

test('un ejercicio con sus datos, y el repetido del celular se descarta', () => {
  const { workouts } = day({ workouts: [
    session('cel', 'celular', '2026-12-23T08:02', 45, { auto: true, type: 79 }),
    session('r', 'reloj', '2026-12-23T08:00', 40, { meters: 6012, activeKcal: 0, totalKcal: 410.4, steps: 6400, hrAvg: 148, hrMax: 171, hr: [0, 140, 150, 160], laps: [[1000, 390000], [12, 5000]] }),
    session('t', 'reloj', '2026-12-23T19:00', 60, { type: 76 })] });
  assert.equal(workouts.length, 2);
  const [run, tennis] = workouts;
  assert.equal(run.id, 'd-2026-12-23-hc-r');
  assert.deepEqual([run.type, run.min, run.km, run.kcal, run.cadence, run.hr], ['carrera', 40, 6.01, 410, 160, [140, 150, 160]]);
  assert.deepEqual(run.splits, [[1, 6.5]]);
  assert.deepEqual([tennis.type, tennis.name, tennis.km, tennis.kcal, tennis.hr], ['otro', 'Tenis', null, null, null]);
});

test('el peso se junta con su composición y no se repite', () => {
  const { weights } = day({ weights: [measure('garmin', '2026-12-23T07:31', 64.2), measure('balanza', '2026-12-23T07:30', 64.23), measure('balanza', '2026-12-23T21:00', 65)],
    fat: [measure('balanza', '2026-12-23T07:30', 28.14)], bone: [measure('balanza', '2026-12-23T07:30', 2.4)] });
  assert.equal(weights.length, 2);
  assert.deepEqual([weights[0].app, weights[0].kg, weights[0].fat, weights[0].lean, weights[0].bone], ['balanza', 64.2, 28.1, 46.2, 2.4]);
  assert.deepEqual([weights[1].kg, weights[1].fat, weights[1].lean], [65, null, null]);
});

test('el recorrido entra en el cuadro con el norte arriba', () => {
  const route = routeOf([[-34.60, -58.40], [-34.59, -58.40], [-34.59, -58.38]]);
  assert.ok(route.every(([x, y]) => x >= 8 && x <= 92 && y >= 6 && y <= 54));
  assert.ok(route[1][1] < route[0][1] && route[2][0] > route[1][0]);
  assert.equal(routeOf([[1, 1], [1, 1]]), null);
});

test('qué leer: la primera vez todo el año, después lo reciente', () => {
  const first = addDays(DAY, -365);
  const covers = (plan, from) => {
    assert.equal(plan[0][1], DAY);
    assert.equal(plan.at(-1)[0], from);
    plan.forEach(([a, b], i) => { assert.ok(a <= b && daysBetween(a, b) < 30); if (i) assert.equal(addDays(b, 1), plan[i - 1][0]); });
  };
  covers(readPlan({}, DAY, first), first);
  assert.deepEqual(readPlan({ done: first, last: DAY }, DAY, first), [[addDays(DAY, -13), DAY]]);
  covers(readPlan({ done: first, last: addDays(DAY, -50) }, DAY, first), addDays(DAY, -52));
  // Cortado a la mitad: sigue desde donde quedó.
  assert.deepEqual(readPlan({ done: addDays(DAY, -300), last: DAY }, DAY, first).at(1), [addDays(DAY, -330), addDays(DAY, -301)]);
});

test('al releer un tramo, lo que ya no está se va', () => {
  assert.deepEqual(mergeDays({ '2026-12-01': 1, '2026-12-20': 2, '2026-12-21': 3 }, { '2026-12-21': 4 }, '2026-12-20', DAY), { '2026-12-01': 1, '2026-12-21': 4 });
});

test('la tienda muestra lo real con lo cargado a mano encima', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const store = createStore(storage, () => new Date(2026, 11, 23, 22), { key: 'x', demo: false });
  assert.equal(store.day(DAY).steps, null);
  store.setReal(daysOf(raw({ steps: [{ day: DAY, count: 8123 }], workouts: [session('r', 'reloj', '2026-12-23T08:00', 40)] }), DAY, DAY));
  assert.equal(store.day(DAY).steps, 8123);
  assert.deepEqual(store.day(DAY).meals, []);
  const { id } = store.day(DAY).workouts[0];
  assert.equal(store.find('workouts', id).min, 40);
  const undo = store.remove('workouts', id);
  assert.equal(store.day(DAY).workouts.length, 0);
  undo();
  assert.equal(store.day(DAY).workouts.length, 1);
  store.setReal({});
  assert.equal(store.day(DAY).steps, null);
});

test('qué llegó y de dónde', () => {
  const days = daysOf(raw({ steps: [{ day: DAY, count: 1 }], weights: [measure('balanza', '2026-12-23T07:30', 64)] }), DAY, DAY);
  const by = Object.fromEntries(arrivals(days).map((a) => [a.kind, a]));
  assert.deepEqual([by.steps.count, by.weight.apps, by.fat.count], [1, ['balanza'], 0]);
});

test('zonas de pulsaciones según la edad', () => {
  const zones = hrZones([90, 120, 140, 160, 180], 50, 35); // Máxima estimada: 185.
  assert.deepEqual(zones, [10, 10, 10, 10, 10]);
});
