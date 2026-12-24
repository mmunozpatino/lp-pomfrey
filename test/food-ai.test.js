import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODELS, foodRequest, readFood } from '../ui/food-ai.js';

const reply = (value, status = 'completed') => ({ status, steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }] }] });

test('el pedido lleva solo la foto y pide no guardarla', () => {
  const request = foodRequest('QUJD');
  assert.equal(request.model, MODELS[0]);
  assert.equal(request.store, false);
  assert.deepEqual(request.input[1], { type: 'image', data: 'QUJD', mime_type: 'image/jpeg' });
  assert.equal(foodRequest('QUJD', MODELS[1]).model, MODELS[1]);
});

test('la respuesta pasa a una comida', () => {
  const { title, items } = readFood(reply({ is_food: true, title: ' Milanesa  con puré ', items: [{ name: 'Milanesa', grams: 182, kcal: 265.4, protein: 20, carbs: 14, fat: 14.24 }, { name: 'Limón', grams: 8, kcal: 30, protein: 1, carbs: 9, fat: 0 }] }));
  assert.equal(title, 'Milanesa con puré');
  assert.deepEqual(items[0], { id: 'foto', name: 'Milanesa', k: 265, p: 20, c: 14, f: 14.2, step: 50, g: 180 });
  assert.equal(items[1].g, 8);
});

test('números imposibles, renglones vacíos y calorías que faltan', () => {
  const { items } = readFood(reply({ is_food: true, title: 'X', items: [{ name: 'A', grams: 99999, kcal: 5000, protein: -3, carbs: 'x', fat: 400 }, { name: '', grams: 10, kcal: 10 }, { name: 'B', grams: 0, kcal: 10 }, { name: 'C', grams: 50, kcal: 0, protein: 10, carbs: 10, fat: 1 }, null] }));
  assert.deepEqual(items.map((i) => [i.name, i.g, i.k, i.p, i.c, i.f]), [['A', 2000, 900, 0, 0, 100], ['C', 50, 89, 10, 10, 1]]);
});

test('sin comida, o algo que no se entiende', () => {
  assert.deepEqual(readFood(reply({ is_food: false, title: '', items: [] })), { title: '', items: [] });
  for (const bad of [null, {}, reply('hola'), reply({ is_food: true }), reply({ is_food: true, items: [] }, 'failed')]) assert.equal(readFood(bad), null);
});
