import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garminArrivals, garminDays, joinDays } from '../ui/garmin.js';
import { createStore } from '../ui/store.js';

const DAY = '2026-12-23';
const local = (at) => Date.parse(`${at}Z`);
const read = (raw, from = DAY, to = DAY) => garminDays(raw, from, to);
const night = (patch = {}) => ({ calendarDate: DAY, sleepTimeSeconds: 27000, deepSleepSeconds: 5400, lightSleepSeconds: 15000, remSleepSeconds: 6600, awakeSleepSeconds: 600,
  sleepStartTimestampLocal: local('2026-12-23T00:10'), sleepEndTimestampLocal: local('2026-12-23T07:50'), sleepScores: { overall: { value: 86 } }, ...patch });
const activity = (patch = {}) => ({ activityId: 7, startTimeLocal: '2026-12-23 10:00:00', duration: 3300, elapsedDuration: 3600, activityType: { typeKey: 'pilates' }, averageHR: 100.4, calories: 162, hrTimeInZone_1: 1800, hrTimeInZone_2: 1500, ...patch });
const hcDay = (patch) => ({ steps: null, sleep: null, workouts: [], weights: [], ...patch });
const hcWorkout = (patch) => ({ id: `d-${DAY}-hc-1`, type: 'movilidad', name: 'Pilates', at: `${DAY}T10:02`, min: 58, km: null, hr: [90, 100, 110], hrAvg: 99, hrMax: null, zones: null, splits: [], kcal: null, route: null, source: 'hc', app: 'x', ...patch });

test('el día trae pasos y lo del cuerpo, y lo que Garmin no sabe no aparece', () => {
  const [day] = Object.values(read({ days: { data: [{ calendarDate: DAY, movement: { steps: { value: 1051 } }, heartRate: { restingValue: 58 }, stress: { avgLevel: -1 }, bodyBattery: { latestValue: 37 }, hydration: { goalInMl: 2100, consumedInFractionalMl: null } }] }, hrv: { hrvSummaries: [{ calendarDate: DAY, lastNightAvg: 44, status: 'BALANCED' }] } }));
  assert.equal(day.steps, 1051);
  assert.deepEqual(day.body, { rest: 58, battery: 37, hrv: 44, hrvStatus: 'equilibrada' });
});

test('sin nada, o con todo en null, no hay días', () => {
  assert.deepEqual(read({ days: null, sleep: null, hrv: null, workouts: [], weights: null }), {});
  assert.deepEqual(read({ days: { data: [{ calendarDate: DAY }, null] }, sleep: [{ calendarDate: DAY, sleepTimeSeconds: null }] }), {});
});

test('la noche: hora local, minutos de cada etapa y puntaje', () => {
  const { sleep } = read({ sleep: [night()] })[DAY];
  assert.equal(sleep.start, '2026-12-23T00:10');
  assert.equal(sleep.end, '2026-12-23T07:50');
  assert.equal(sleep.minutes, 450);
  assert.deepEqual(sleep.stages, [['deep', 90], ['light', 250], ['rem', 110], ['awake', 10]]);
  assert.equal(sleep.score, 86);
});

test('los ejercicios: tipo, zonas en minutos, y sin las partes de uno múltiple', () => {
  const { workouts } = read({ workouts: [activity(), activity({ activityId: 8, parentId: 7 }), activity({ activityId: 9, activityType: { typeKey: 'algo_nuevo' }, activityName: 'Kin-ball', startTimeLocal: '2026-12-23 18:00:00' })] })[DAY];
  assert.deepEqual(workouts.map((w) => [w.name, w.type, w.min]), [['Pilates', 'movilidad', 55], ['Kin-ball', 'otro', 55]]);
  assert.deepEqual(workouts[0].zones, [30, 25, 0, 0, 0]);
});

test('el peso puede venir en gramos o en kilos', () => {
  const at = new Date(`${DAY}T08:00`).getTime();
  const { weights } = read({ weights: [{ timestampGMT: at, weight: 70100, bodyFat: 25, boneMass: 2500 }, { timestampGMT: at + 3600000, weight: 70.1 }] })[DAY];
  assert.deepEqual(weights.map((w) => [w.at, w.kg, w.bone]), [[`${DAY}T08:00`, 70.1, 2.5], [`${DAY}T09:00`, 70.1, null]]);
});

test('lo que cae fuera del tramo no entra', () => {
  assert.deepEqual(read({ workouts: [activity({ startTimeLocal: '2026-12-22 10:00:00' })] }), {});
});

test('junto con Health Connect: los pasos de Garmin, las etapas de Health Connect con el puntaje', () => {
  const garmin = read({ days: { data: [{ calendarDate: DAY, movement: { steps: { value: 1051 } } }] }, sleep: [night()] });
  const staged = { start: '2026-12-23T00:10', end: '2026-12-23T07:50', minutes: 450, app: 'x', stages: [['light', 250], ['deep', 90], ['rem', 110], ['awake', 10]] };
  const joined = joinDays({ [DAY]: hcDay({ steps: 1041, sleep: staged }) }, garmin)[DAY];
  assert.equal(joined.steps, 1051);
  assert.deepEqual(joined.sleep, { ...staged, score: 86 });
  // Sin etapas en Health Connect, sirve más la de Garmin. Con una siesta anotada como noche, también.
  assert.equal(joinDays({ [DAY]: hcDay({ sleep: { ...staged, stages: [['asleep', 450]] } }) }, garmin)[DAY].sleep.source, 'garmin');
  assert.equal(joinDays({ [DAY]: hcDay({ sleep: { ...staged, start: `${DAY}T15:00`, end: `${DAY}T16:00`, minutes: 60 } }) }, garmin)[DAY].sleep.minutes, 450);
  // Garmin todavía sin pasos de hoy: los de Health Connect.
  assert.equal(joinDays({ [DAY]: hcDay({ steps: 900 }) }, { [DAY]: { ...garmin[DAY], steps: 0 } })[DAY].steps, 900);
});

test('el mismo ejercicio por los dos lados es uno solo, con lo mejor de cada uno', () => {
  const garmin = read({ workouts: [activity(), activity({ activityId: 9, startTimeLocal: '2026-12-23 18:00:00' })] });
  const { workouts } = joinDays({ [DAY]: hcDay({ workouts: [hcWorkout()] }) }, garmin)[DAY];
  assert.equal(workouts.length, 2);
  assert.equal(workouts[0].id, `d-${DAY}-hc-1`);
  assert.deepEqual([workouts[0].min, workouts[0].hrAvg, workouts[0].kcal, workouts[0].hr.length], [55, 100, 162, 3]);
  assert.equal(workouts[1].source, 'garmin');
});

test('el mismo peso no se repite; uno distinto sí se ve', () => {
  const w = (id, at, kg) => ({ id, at: `${DAY}T${at}`, kg, fat: null, lean: null, bone: null, source: id[0] === 'h' ? 'hc' : 'garmin' });
  const { weights } = joinDays({ [DAY]: hcDay({ weights: [w('h1', '08:00', 70.1)] }) }, { [DAY]: { ...hcDay(), body: null, weights: [w('g1', '08:04', 70.2), w('g2', '12:00', 70.1), w('g3', '20:00', 71)] } })[DAY];
  assert.deepEqual(weights.map((x) => x.id), ['h1', 'g3']);
});

test('lo que se borró cuando solo estaba en Garmin sigue borrado al llegar por Health Connect', () => {
  const data = new Map();
  const store = createStore({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }, () => new Date(`${DAY}T20:00`), { key: 'x', demo: false });
  const garmin = read({ workouts: [activity()] });
  store.setReal(garmin);
  store.remove('workouts', store.day(DAY).workouts[0].id);
  store.setReal(joinDays({ [DAY]: hcDay({ workouts: [hcWorkout()] }) }, garmin));
  assert.equal(store.day(DAY).workouts.length, 0);
});

test('qué llegó, para Ajustes', () => {
  const found = Object.fromEntries(garminArrivals(read({ sleep: [night()], workouts: [activity()] })).map((a) => [a.kind, a.count]));
  assert.deepEqual([found.sleep, found.score, found.workout, found.stress], [1, 1, 1, 0]);
});

test('los factores del puntaje: calificación, rango ideal y solo lo que manda Garmin', () => {
  const item = (qualifierKey, optimalStart, optimalEnd, more = {}) => ({ value: 50, qualifierKey, optimalStart, optimalEnd, ...more });
  const factorsOf = (patch) => Object.fromEntries((read({ sleep: [night(patch)] })[DAY].sleep.factors ?? []).map((f) => [f.type, f]));
  const full = factorsOf({ awakeCount: 2, avgSleepStress: 21.4, sleepScores: {
    overall: { value: 68 }, totalDuration: item('FAIR', 28800, 28800), stress: item('FAIR', 0, 15), awakeCount: item('GOOD', 0, 1), lightPercentage: item('INVALID', 30, 64),
    deepPercentage: item('EXCELLENT', 16, 33, { idealStartInSeconds: 4320, idealEndInSeconds: 8910 }), remPercentage: item('POOR', 21, 31),
  } });
  assert.deepEqual(full.duration, { type: 'duration', value: 450, level: 'fair', ideal: [480, 480] });
  assert.deepEqual(full.stress, { type: 'stress', value: 21, level: 'fair', ideal: [0, 15] });
  assert.deepEqual(full.deep, { type: 'deep', value: 90, level: 'great', ideal: [72, 149] });
  assert.deepEqual(full.light, { type: 'light', value: 250, ideal: [135, 288] });
  assert.deepEqual(full.rem.ideal, [95, 140]);
  assert.deepEqual(full.awake, { type: 'awake', value: 10, level: 'good', ideal: [0, 1], times: 2 });
  const some = factorsOf({ avgSleepStress: -1, sleepScores: { overall: { value: 68 }, remPercentage: item('POOR') } });
  assert.deepEqual(Object.keys(some), ['duration', 'deep', 'light', 'rem', 'awake']);
  assert.deepEqual(some.duration, { type: 'duration', value: 450 });
  assert.equal(read({ sleep: [night()] })[DAY].sleep.factors, undefined);
});
