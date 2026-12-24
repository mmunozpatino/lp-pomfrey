import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as h from '../ui/health.js';

const food = (g, k) => ({ g, k, p: 0, c: 0, f: 0 });
const day = (patch) => ({ steps: 8000, sleep: { minutes: 430 }, workouts: [], meals: [], weights: [], ...patch });
const meals = (...kcals) => kcals.map((k) => ({ items: [food(100, k)] }));
const states = (d, phase) => Object.fromEntries(h.goalStatus(d, h.DEFAULT_GOALS, phase).map((s) => [s.goal, `${s.state}: ${s.text}`]));

test('fechas y horas', () => {
  assert.equal(h.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(h.daysBetween('2026-02-27', '2026-03-02'), 3);
  assert.equal(h.weekStart('2026-12-23'), '2026-12-21');
  assert.equal(h.weekStart('2026-12-20'), '2026-12-14');
  assert.equal(h.atMinutes('2026-12-23', -10), '2026-12-22T23:50');
  assert.equal(h.atMinutes('2026-12-23', 1450), '2026-12-24T00:10');
  assert.equal(h.dayName('2026-12-23'), 'Miércoles 23');
  assert.equal(h.dayName('2026-11-30', '2026-12-23'), 'Lunes 30 de noviembre');
  assert.equal(h.relativeDay('2026-12-22', '2026-12-23'), 'Ayer');
});

test('números y textos', () => {
  assert.equal(h.num(1234567), '1.234.567');
  assert.equal(h.hm(430), '7 h 10');
  assert.equal(h.hm(425), '7 h 05');
  assert.equal(h.hm(420), '7 h');
  assert.equal(h.hm(20), '20 min');
  assert.equal(h.pace(7.2333), '7:14');
  assert.equal(h.pace(6.9999), '7:00');
  assert.equal(h.parseNumber('64,2'), 64.2);
  assert.equal(h.parseNumber('abc'), null);
  assert.equal(h.parseNumber(''), null);
  assert.equal(h.joinWords(['jueves', 'lunes', 'sábado']), 'jueves, lunes y sábado');
});

test('hoy, lo que falta sigue abierto; el sueño ya no', () => {
  const s = states(day({ meals: meals(320, 760) }), 'open');
  assert.equal(s.steps, 'open: Faltan 2.000');
  assert.equal(s.sleep, 'miss: Faltaron 20 min');
  assert.equal(s.move, 'open: Faltan 30 min');
  assert.equal(s.kcal, 'open: Quedan 820');
});

test('las calorías se cumplen al terminar el día, con comidas anotadas y sin pasarse', () => {
  const two = day({ meals: meals(600, 600) });
  assert.equal(states(two, 'past').kcal, 'ok: Cumplido');
  assert.equal(states(two, 'closing').kcal, 'open: Quedan 700');
  assert.equal(states(day({ meals: meals(400, 500, 600) }), 'closing').kcal, 'ok: Cumplido');
  assert.equal(states(day({ meals: meals(2000) }), 'open').kcal, 'miss: Te pasaste por 100');
  assert.equal(states(day({}), 'past').kcal, 'none: Sin anotar');
  assert.equal(states(day({ meals: meals(300) }), 'past').kcal, 'none: Faltó anotar');
});

test('un día sin datos no cumple ni falla', () => {
  const s = h.goalStatus(day({ steps: null, sleep: null }), h.DEFAULT_GOALS, 'past');
  assert.deepEqual(s.map((x) => x.state), ['none', 'none', 'none', 'none']);
  assert.equal(h.metCount(s), 0);
});

test('cambiar un objetivo no cambia los días anteriores', () => {
  const log = [{ from: '2000-01-01', ...h.DEFAULT_GOALS }];
  const next = h.changeGoals(log, '2026-12-23', { steps: 7000 });
  assert.equal(h.goalsAt(next, '2026-12-22').steps, 10000);
  assert.equal(h.goalsAt(next, '2026-12-23').steps, 7000);
  assert.equal(h.goalsAt(next, '2027-01-01').steps, 7000);
  assert.equal(h.changeGoals(next, '2026-12-23', { steps: 8000 }).length, 2);
});

test('− y + van de paso en paso y no se salen del rango', () => {
  assert.equal(h.stepGoal('steps', 7250, 1), 7500);
  assert.equal(h.stepGoal('steps', 7250, -1), 7000);
  assert.equal(h.stepGoal('kcal', 2070, 1), 2100);
  assert.equal(h.stepGoal('kcal', 1200, -1), 1200);
  assert.equal(h.stepGoal('sleep', 660, 1), 660);
});

test('calorías para mantener el peso y consejos', () => {
  assert.equal(h.dailyKcal(h.DEFAULT_PROFILE, 64.2), 2070);
  assert.ok(h.dailyKcal({ ...h.DEFAULT_PROFILE, sex: 'm' }, 64.2) > 2070);
  assert.equal(h.goalAdvice('kcal', 1900, 2070).text, 'Para mantener tu peso: 2.070');
  assert.equal(h.goalAdvice('kcal', 2000, 2070).ok, true);
  assert.equal(h.goalAdvice('steps', 5000).ok, false);
});

test('línea de tiempo: lo último primero', () => {
  const d = day({ sleep: { end: '2026-12-23T07:00', minutes: 430 }, meals: [{ at: '2026-12-23T13:10' }, { at: '2026-12-23T08:30' }], workouts: [{ at: '2026-12-23T07:30' }], weights: [{ at: '2026-12-23T07:05' }] });
  assert.deepEqual(h.timeline(d).map((e) => e.type), ['meal', 'meal', 'workout', 'weight', 'sleep']);
});

test('cambios de peso', () => {
  const w = (at, kg) => ({ at, kg });
  assert.equal(h.weightChange(w('2026-12-23T07:05', 64.2), w('2026-12-20T08:50', 64.4), '2026-12-23'), '0,2 kg menos que el domingo');
  assert.equal(h.weightChange(w('2026-12-23T07:05', 64.2), null, '2026-12-23'), 'Primera vez');
  assert.equal(h.trend(64.6, 64.2), 'Bajó 0,4 kg');
});

test('sin registrar comidas son tres objetivos y cumplirlos todos tiene el color más fuerte', () => {
  const full = day({ steps: 12000, sleep: { minutes: 460 }, workouts: [{ min: 40 }] });
  const s = h.goalStatus(full, h.DEFAULT_GOALS, 'past', false);
  assert.deepEqual(s.map((x) => x.goal), ['steps', 'sleep', 'move']);
  assert.equal(h.metCount(s), 3);
  assert.deepEqual([0, 1, 2, 3].map((n) => h.metLevel(n, 3)), [0, 1, 3, 4]);
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => h.metLevel(n)), [0, 1, 2, 3, 4]);
});

test('el puntaje del sueño, con los cortes de Garmin', () => {
  assert.deepEqual([100, 90, 89, 80, 79, 60, 59, 0].map((n) => h.sleepScoreLevel(n).level), ['great', 'great', 'good', 'good', 'fair', 'fair', 'poor', 'poor']);
});

test('lo habitual de cada persona', () => {
  const past = [50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60];
  const usual = h.usualRange(past, 54);
  assert.deepEqual([usual.low, usual.high, usual.state], [51, 59, 'in']);
  assert.ok(usual.from > 0 && usual.from < usual.at && usual.at < usual.to && usual.to < 1);
  assert.equal(h.usualRange(past, 48).state, 'under');
  // Un valor muy fuera de lo común entra igual en la barra.
  const far = h.usualRange(past, 120);
  assert.deepEqual([far.state, far.at], ['over', 1]);
  // Sin el dato de hoy se sabe el rango, pero no dónde cae.
  assert.deepEqual([h.usualRange(past, null).state, h.usualRange(past, null).at], [null, null]);
  // Los días sin datos no cuentan, y con pocos no se dice nada.
  assert.equal(h.usualRange([50, null, 51, null, 52, 53, 54, 55], 52), null);
  // Siempre igual: no se rompe.
  const same = h.usualRange(Array(8).fill(97), 97);
  assert.deepEqual([same.state, same.from, same.at], ['in', 0.5, 0.5]);
});
