import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, PLATES, RECIPES, USDA, foodById, itemOf, parseMeal, plateMeal, searchFoods, sourceOf, sourceText, titleOf } from '../ui/foods.js';

const read = (text) => parseMeal(text).items.map((item) => `${item.id} ${item.g}`);

test('la lista de comidas está completa y las calorías cierran con lo que aportan', () => {
  assert.equal(new Set(FOODS.map((f) => f.id)).size, FOODS.length);
  for (const f of FOODS) {
    assert.ok(f.unit > 0 && f.step > 0, f.name);
    if (['vino', 'cerveza'].includes(f.id)) continue; // el alcohol también suma calorías
    const macros = f.p * 4 + f.c * 4 + f.f * 9;
    assert.ok(Math.abs(macros - f.k) <= Math.max(14, f.k * 0.16), `${f.name}: ${macros} y ${f.k}`);
  }
  for (const plates of Object.values(PLATES)) for (const plate of plates) assert.ok(plateMeal(plate).items.length);
});

test('buscar sin tildes, en plural y por otros nombres', () => {
  assert.equal(searchFoods('cafe con leche')[0].id, 'cafeleche');
  assert.equal(searchFoods('huevos')[0].id, 'huevo');
  assert.deepEqual(searchFoods('pescado').map((f) => f.id).sort(), ['merluza', 'salmon']);
  assert.equal(searchFoods('mila')[0].name.startsWith('Milanesa'), true);
  assert.deepEqual(searchFoods('xyz'), []);
});

test('entender lo escrito', () => {
  assert.deepEqual(read('milanesa con ensalada'), ['milanesa 150', 'ensalada 100']);
  assert.deepEqual(read('2 huevos y 150 g de pollo'), ['huevo 100', 'pollo 150']);
  assert.deepEqual(read('Café con leche con dos medialunas'), ['cafeleche 250', 'medialuna 90']);
  assert.deepEqual(read('sándwich de jamón y queso, una manzana'), ['sandwich 130', 'manzana 170']);
  assert.deepEqual(parseMeal('pollo con flurbos').unknown, ['flurbos']);
  assert.deepEqual(parseMeal('   '), { items: [], unknown: [] });
});

test('nombre de la comida', () => {
  const items = ['pollo', 'arroz', 'ensalada', 'aceite'].map((id) => ({ ...foodById(id) }));
  assert.equal(titleOf(items), 'Pollo a la plancha, arroz blanco y ensalada');
});

test('cada comida dice de dónde salen sus calorías', () => {
  const ids = FOODS.map((f) => f.id);
  for (const id of [...Object.keys(USDA), ...Object.keys(RECIPES)]) assert.ok(ids.includes(id), id);
  assert.deepEqual(Object.keys(RECIPES).filter((id) => id in USDA), []);
  assert.deepEqual(FOODS.filter((f) => sourceOf(f) === 'aprox').map((f) => f.id), ['milasoja', 'mate']);
  const text = sourceText(['pollo', 'milanesa', 'mate'].map((id) => itemOf(foodById(id))));
  assert.equal(text, 'Calorías según USDA, la base de alimentos de Estados Unidos. Calculado con una receta típica: milanesa de carne. Aproximado, sin fuente oficial: mate.');
  assert.equal(sourceText([itemOf(foodById('mate'))]), 'Aproximado, sin fuente oficial: mate.');
  // Una comida guardada con los valores de antes, o que no salió de la lista, no dice una fuente que no es.
  assert.equal(sourceText([{ ...itemOf(foodById('pan')), k: 1 }, { id: 'propia', name: 'Guiso', k: 200 }]), '');
});
