import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../ui/store.js';
import { fullDay } from '../ui/demo.js';
import { addDays, dayKcal, hasData, metCount, goalStatus, DEFAULT_GOALS, lastDays } from '../ui/health.js';

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
const at = (h, m = 0) => () => new Date(2026, 11, 23, h, m);

test('los datos de prueba son siempre los mismos y creíbles', () => {
  assert.deepEqual(fullDay('2026-12-23'), fullDay('2026-12-23'));
  const days = lastDays('2026-12-22', 365).map(fullDay);
  for (const d of days) {
    assert.equal(d.meals.length, 4);
    assert.ok(d.steps > 4000 && d.steps < 22000, `pasos ${d.steps}`);
    assert.ok(d.sleep.minutes >= 370 && d.sleep.minutes <= 500);
    const total = d.sleep.stages.reduce((sum, [, m]) => sum + m, 0);
    const awake = d.sleep.stages.filter(([t]) => t === 'awake').reduce((sum, [, m]) => sum + m, 0);
    assert.equal(total - awake, d.sleep.minutes);
    const kcal = dayKcal(d);
    assert.ok(kcal > 1100 && kcal < 2900, `kcal ${kcal}`);
  }
  const met = days.map((d) => metCount(goalStatus(d, DEFAULT_GOALS)));
  const mean = met.reduce((a, b) => a + b, 0) / met.length;
  assert.ok(mean > 1.8 && mean < 3.2, `promedio de objetivos ${mean}`);
  assert.ok(met.includes(4) && met.includes(1));
});

test('hoy solo trae lo que ya pasó', () => {
  const morning = createStore(memory(), at(9)).day('2026-12-23');
  const night = createStore(memory(), at(23)).day('2026-12-23');
  assert.ok(morning.meals.length < night.meals.length);
  assert.ok(morning.steps < night.steps);
  assert.equal(night.meals.length, 4);
  assert.equal(createStore(memory(), at(3)).day('2026-12-23').sleep, null);
});

test('agregar, cambiar, borrar y deshacer', () => {
  const storage = memory();
  const store = createStore(storage, at(22));
  const today = store.today();
  const before = store.day(today).meals.length;
  const undo = store.put('meals', { at: `${today}T21:40`, kind: 'Cena', title: 'Banana', items: [{ g: 100, k: 89 }] });
  assert.equal(store.day(today).meals.length, before + 1);
  assert.equal(createStore(storage, at(22)).day(today).meals.length, before + 1, 'queda guardado');
  undo();
  assert.equal(store.day(today).meals.length, before);
  const demo = store.day(today).meals[0];
  const back = store.remove('meals', demo.id);
  assert.equal(store.find('meals', demo.id), null);
  assert.equal(store.day(today).meals.length, before - 1);
  back();
  store.put('meals', { ...demo, title: 'Otro nombre' });
  assert.equal(store.day(today).meals.length, before);
  assert.equal(store.find('meals', demo.id).title, 'Otro nombre');
});

test('mover una comida a otro día la saca del anterior', () => {
  const store = createStore(memory(), at(22));
  const today = store.today();
  const meal = store.day(today).meals[0];
  store.put('meals', { ...meal, at: `${addDays(today, -1)}T09:00` });
  assert.equal(store.day(today).meals.some((m) => m.id === meal.id), false);
  assert.equal(store.day(addDays(today, -1)).meals.some((m) => m.id === meal.id), true);
});

test('momentos de prueba: día redondo y sin datos', () => {
  const store = createStore(memory(), at(10));
  store.setGoals({ steps: 14000, sleep: 500, move: 60, kcal: 1500 });
  store.setScene('redondo');
  assert.equal(metCount(store.status(store.today())), 4);
  store.setScene('vacio');
  assert.equal(hasData(store.day(store.today())), false);
  assert.equal(store.lastWorkout(), null);
  assert.deepEqual(store.weights(), []);
});

test('sin lugar para guardar avisa y no se queda con el cambio', () => {
  const store = createStore({ getItem: () => null, setItem: () => { throw new Error('quota'); } }, at(10));
  assert.throws(() => store.setGoals({ steps: 5000 }), /lugar/);
  assert.equal(store.goals().steps, 10000);
});

test('datos rotos no impiden abrir', () => {
  assert.equal(createStore({ getItem: () => '{roto', setItem() {} }, at(10)).goals().steps, 10000);
});
