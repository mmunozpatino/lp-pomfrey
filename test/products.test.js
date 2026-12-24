import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCode, productOf, stepFor } from '../ui/products.js';

test('códigos: el dígito de control descarta los mal leídos', () => {
  assert.equal(cleanCode('3017620422003'), '3017620422003');
  assert.equal(cleanCode(' 3017 6204 22003 '), '3017620422003');
  assert.equal(cleanCode('3017620422004'), null);
  assert.equal(cleanCode('036000291452'), '036000291452');
  assert.equal(cleanCode('96385074'), '96385074');
  for (const bad of ['', null, '123', 'hola', '30176204220031']) assert.equal(cleanCode(bad), null);
});

const card = (product) => ({ status: 1, product });
test('la ficha de un producto', () => {
  const { name, item, guessed } = productOf(card({ product_name: 'Yogur  natural', brands: 'Marca Inventada, Otra', serving_quantity: '125', nutriments: { 'energy-kcal_100g': 61.4, proteins_100g: 3.46, carbohydrates_100g: '4,7', fat_100g: 3 } }), '96385074');
  assert.equal(name, 'Yogur natural, Marca Inventada');
  assert.deepEqual(item, { id: '96385074', name, k: 61, p: 3.5, c: 4.7, f: 3, step: 25, g: 125 });
  assert.equal(guessed, false);
});

test('fichas incompletas o raras', () => {
  assert.equal(productOf({ status: 0 }, '1'), null);
  assert.equal(productOf(null, '1'), null);
  assert.equal(productOf(card({ product_name: 'Té', nutriments: {} }), '1').item, null);
  // Solo kJ, y kJ cargados como calorías.
  assert.equal(productOf(card({ product_name: 'A', nutriments: { energy_100g: 1000 } }), '1').item.k, 239);
  assert.equal(productOf(card({ product_name: 'A', nutriments: { 'energy-kcal_100g': 1800 } }), '1').item.k, 430);
  const plain = productOf(card({ brands: 'Marca', nutriments: { 'energy-kcal_100g': 0 } }), '1');
  assert.deepEqual([plain.name, plain.item.k, plain.item.g, plain.guessed], ['Marca', 0, 100, true]);
  assert.equal(productOf(card({ product_name: 'Galletitas MARCA', brands: 'Marca', nutriments: {} }), '1').name, 'Galletitas MARCA');
});

test('el botón + suma en números redondos', () => {
  assert.deepEqual([1, 25, 30, 100, 180, 400].map(stepFor), [5, 5, 10, 25, 50, 100]);
});
