import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOME_ITEMS, addItem, cleanHome, hiddenItems, hideItem, homeBlocks, moveItem, originalHome, resizeItem, sameHome } from '../ui/home.js';
import { createStore } from '../ui/store.js';

const ids = (items) => items.map((item) => item.id).join(' ');
const of = (text) => text.split(' ').map((part) => ({ id: part.slice(0, -2), size: { b: 'big', q: 'square', s: 'small' }[part.at(-1)] }));
const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
const clock = () => new Date(2026, 11, 23, 18);

test('el orden de fábrica tiene todo; la fuerza, solo con objetivo', () => {
  assert.equal(originalHome(2).length, Object.keys(HOME_ITEMS).length);
  assert.deepEqual(hiddenItems(originalHome(null)), ['fuerza']);
  assert.deepEqual(cleanHome(originalHome(2)), originalHome(2));
});

test('los chicos seguidos comparten tarjeta y un cuadrado solo se estira', () => {
  const blocks = homeBlocks(of('ultimo:b pasos:q peso:q agua:s estres:s sueno:q reposo:s'));
  assert.deepEqual(blocks.map((b) => [b.type, ids(b.items)]), [['big', 'ultimo'], ['square', 'pasos peso'], ['small', 'agua estres'], ['wide', 'sueno'], ['small', 'reposo']]);
  assert.deepEqual(homeBlocks(of('pasos:q peso:q agua:q')).map((b) => b.type), ['square', 'wide']);
  assert.deepEqual(homeBlocks([]), []);
});

test('mover, cambiar el tamaño, ocultar y agregar no tocan la lista original', () => {
  const start = of('ultimo:b pasos:q peso:q');
  assert.equal(ids(moveItem(start, 'peso', 0)), 'peso ultimo pasos');
  assert.equal(ids(moveItem(start, 'ultimo', 1)), 'pasos ultimo peso');
  assert.equal(ids(moveItem(start, 'ultimo', 99)), 'pasos peso ultimo');
  assert.equal(ids(moveItem(start, 'pasos', -1)), 'pasos ultimo peso');
  assert.equal(moveItem(start, 'agua', 0), start);
  assert.equal(resizeItem(start, 'pasos', 'small')[1].size, 'small');
  assert.equal(ids(hideItem(start, 'pasos')), 'ultimo peso');
  assert.deepEqual(addItem(start, 'agua').at(-1), { id: 'agua', size: 'square' });
  assert.equal(ids(start), 'ultimo pasos peso');
});

test('lo guardado se limpia: sin desconocidos, tamaños raros ni repetidos', () => {
  assert.deepEqual(cleanHome([{ id: 'pasos', size: 'big' }, { id: 'pasos', size: 'small' }, { id: 'nuevo', size: 'big' }, { id: 'toString', size: 'big' }, { id: 'agua', size: 'enorme' }, null]), [{ id: 'pasos', size: 'big' }]);
  assert.equal(cleanHome('x'), null);
  assert.deepEqual(cleanHome([]), []);
});

test('Hoy se guarda en el dispositivo y puede quedar vacía', () => {
  const storage = memory();
  const store = createStore(storage, clock);
  assert.ok(sameHome(store.home(), originalHome(null)));
  store.setHome(of('agua:b pasos:s'));
  assert.equal(ids(createStore(storage, clock).home()), 'agua pasos');
  store.setHome([]);
  assert.deepEqual(createStore(storage, clock).home(), []);
});

test('guardar el orden de fábrica es no tener uno propio: la fuerza aparece al ponerle objetivo', () => {
  const store = createStore(memory(), clock);
  store.setHome(originalHome(null));
  assert.equal(store.state.home, null);
  store.setGoals({ strength: 2 });
  assert.equal(store.home().at(-1).id, 'fuerza');
  // Con un orden propio, no se agrega sola.
  store.setHome(of('pasos:b'));
  assert.equal(ids(store.home()), 'pasos');
});

test('los datos de prueba traen lo del cuerpo, y el agua crece durante el día', () => {
  const day = (h) => createStore(memory(), () => new Date(2026, 11, 23, h)).day('2026-12-23').body;
  assert.equal(day(3), null);
  assert.ok(day(9).water < day(22).water);
  assert.ok(day(22).battery > 0 && day(22).battery <= 100);
  assert.equal(createStore(memory(), clock, { demo: false }).day('2026-12-23').body ?? null, null);
});
