import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_DATA_KEY, SESSION_KEY, TEST_KEY, accountDataKey, initials, personOf, readSession, sessionMode, signInError } from '../ui/session.js';
import { createStore } from '../ui/store.js';

const memory = (start = {}) => {
  const data = new Map(Object.entries(start));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
const ana = JSON.stringify({ uid: 'u1', name: 'Ana Prueba', email: 'ana@ejemplo.test' });
const clock = () => new Date(2026, 11, 23, 12);

test('con qué arranca la app', () => {
  assert.equal(sessionMode(false, memory({ [SESSION_KEY]: ana })).mode, 'demo');
  assert.equal(sessionMode(false, memory()).canLogin, false);
  assert.equal(sessionMode(true, memory()).mode, 'login');
  const account = sessionMode(true, memory({ [SESSION_KEY]: ana }));
  assert.equal(account.mode, 'account');
  assert.equal(account.key, accountDataKey('u1'));
  // El modo de prueba elegido no cierra la sesión.
  const demo = sessionMode(true, memory({ [SESSION_KEY]: ana, [TEST_KEY]: 'si' }));
  assert.equal(demo.mode, 'demo');
  assert.equal(demo.key, DEMO_DATA_KEY);
  assert.equal(demo.user.uid, 'u1');
});

test('una sesión guardada rota pide entrar', () => {
  for (const broken of ['{', 'null', '{}', '{"uid":""}', '{"uid":3}']) assert.equal(readSession(memory({ [SESSION_KEY]: broken })), null);
});

test('los datos de una cuenta no se mezclan con los de prueba ni con los de otra', () => {
  const storage = memory();
  const one = createStore(storage, clock, { key: accountDataKey('u1'), demo: false });
  assert.equal(one.day('2026-12-22').steps ?? null, null);
  assert.equal(one.day('2026-12-22').meals.length, 0);
  assert.equal(one.lastWorkout(), null);
  one.put('weights', { at: '2026-12-23T08:00', kg: 60 });
  assert.equal(one.weights().length, 1);
  assert.equal(createStore(storage, clock, { key: accountDataKey('u1'), demo: false }).weights()[0].kg, 60);
  assert.equal(createStore(storage, clock, { key: accountDataKey('u2'), demo: false }).weights().length, 0);
  assert.ok(createStore(storage, clock).weights().every((w) => !w.id.startsWith('m-')));
});

test('en una cuenta nueva el perfil no se da por cierto hasta guardarlo', () => {
  const storage = memory();
  const store = createStore(storage, clock, { key: accountDataKey('u1'), demo: false });
  assert.equal(store.hasProfile, false);
  store.setProfile({ age: 40 });
  assert.equal(store.hasProfile, true);
  assert.equal(createStore(storage, clock, { key: accountDataKey('u1'), demo: false }).hasProfile, true);
  assert.equal(createStore(memory(), clock).hasProfile, true);
});

test('nombre, iniciales y errores', () => {
  assert.equal(personOf({ uid: 'u', displayName: null, email: 'ana@ejemplo.test' }).name, 'ana@ejemplo.test');
  assert.equal(initials('  ana  maría prueba '), 'AM');
  assert.equal(initials(''), '?');
  assert.equal(signInError(new Error('The user canceled the sign-in flow.')), '');
  assert.match(signInError(new Error('No credentials available')), /No encontré una cuenta/);
  assert.match(signInError({ code: 'auth/network-request-failed', message: 'x' }), /conexión/);
  assert.match(signInError(new Error('raro')), /raro/);
});
