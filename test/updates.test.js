import { test } from 'node:test';
import assert from 'node:assert/strict';
import { megabytes, parseReleaseNotes } from '../ui/updates.js';
import { parseLog, releaseNotes } from '../scripts/changelog.mjs';

test('las novedades de la release vuelven a ser título y explicación', () => {
  const changes = [
    { title: 'Barra de progreso al actualizar', body: 'Muestra cuánto se bajó.\n\nY queda más linda.' },
    { title: 'Arreglo chico', body: '' },
  ];
  assert.deepEqual(parseReleaseNotes(releaseNotes({ changes })), changes);
});

test('sin cambios no muestra nada', () => {
  assert.deepEqual(parseReleaseNotes(releaseNotes({ changes: [] })), []);
  assert.deepEqual(parseReleaseNotes(''), []);
  assert.deepEqual(parseReleaseNotes(null), []);
});

test('un texto suelto es un cambio', () => {
  assert.deepEqual(parseReleaseNotes('Arreglos varios'), [{ title: 'Arreglos varios', body: '' }]);
});

test('megabytes con un decimal y coma', () => {
  assert.equal(megabytes(4404019), '4,2 MB');
  assert.equal(megabytes(0), '0,0 MB');
  assert.equal(megabytes(undefined), '0,0 MB');
});

test('CHANGELOG.md: cada versión con su fecha y sus cambios', async () => {
  const { changelogMarkdown } = await import('../scripts/changelog.mjs');
  const md = changelogMarkdown({ versions: [
    { version: '0.1.2', date: '2026-12-16', changes: [{ title: 'Algo nuevo', body: 'Explicación.' }] },
    { version: '0.1.1', date: '2026-12-15', changes: [] },
  ] });
  assert.match(md, /^# Novedades de LP Pomfrey\n/);
  assert.match(md, /## 0\.1\.2 \(2026-12-16\)\n\n- Algo nuevo\n\n  Explicación\.\n/);
  assert.match(md, /## 0\.1\.1 \(2026-12-15\)\n\nSin cambios en la app\.\n$/);
});

test('de un PR: sin su número ni la firma de quien lo escribió, y con las listas renglón por renglón', () => {
  const log = '\x1eAlgo nuevo (#7)\x1fUna explicación\ncortada en dos.\n\n- Uno\n- Dos\n  largo\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n\nCo-Authored-By: X <x@ejemplo.test>\n';
  const changes = parseLog(log);
  assert.deepEqual(changes, [{ title: 'Algo nuevo', body: 'Una explicación cortada en dos.\n\n- Uno\n- Dos largo' }]);
  assert.deepEqual(parseReleaseNotes(releaseNotes({ changes })), changes);
});
