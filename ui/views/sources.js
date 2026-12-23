// De dónde salen los datos: conectar Health Connect y ver qué llega y de qué app.
import { store } from '../app-store.js';
import { back, currentView, el, go, icon, openSheet, pageHead, render, sheetOpen, toast } from '../dom.js';
import { garmin } from '../garmin-sync.js';
import { appName, connectHealth, disconnectHealth, health, openHealthSettings, syncHealth } from '../health-sync.js';
import { arrivals } from '../health-connect.js';
import { joinWords, plural, relativeDay } from '../health.js';

const fail = (error) => { if (error.code !== 'again') toast(error.message); };

async function connect() {
  try {
    const { state, granted } = await connectHealth();
    if (state !== 'available') go('sources');
    else if (!granted.length) toast('Sin permisos no se puede leer nada. Podés darlos desde Health Connect.');
    else if (currentView().view !== 'sources') go('sources');
  } catch (error) {
    fail(error);
  }
}

/** En Hoy, mientras no esté conectado. */
export const connectCard = () => health.possible && !health.connected && !garmin.connected && health.status?.state !== 'unavailable' && el('button', { type: 'button', class: 'card row-card', onclick: () => go('sources') }, icon('move'),
  el('span', { class: 'grow' }, el('strong', {}, 'Conectar Health Connect'), el('span', {}, 'Para ver tus pasos, sueño, ejercicios y peso')), icon('next', 20));

const pill = (text, cls = '') => el('span', { class: `pill ${cls}` }, text);
/** El resumen en Ajustes. */
export function sourcesList() {
  const row = (source, view, name, title, sub) => {
    const state = !source.connected ? 'Sin conectar' : source.problem?.code === 'key' ? 'Falta la clave' : source.reading ? 'Leyendo' : 'Conectado';
    const inside = [icon(name), el('span', { class: 'grow' }, el('strong', {}, title), el('span', {}, sub)), pill(state, source.connected && source.problem?.code !== 'key' ? 'ok' : '')];
    return store.demo ? el('div', { class: 'list-row' }, inside) : el('button', { type: 'button', class: 'list-row', onclick: () => go(view) }, inside);
  };
  return el('div', { class: 'card list' },
    row(health, 'sources', 'move', 'Health Connect', 'Pasos, sueño, ejercicios y peso, de todas tus apps'),
    row(garmin, 'garmin', 'spark', 'Garmin Connect', 'Directo de Garmin: suma Body Battery, estrés y más'),
    store.tracksFood && el('div', { class: 'list-row' }, icon('camera'), el('span', { class: 'grow' }, el('strong', {}, 'Fotos de comida'), el('span', {}, 'Reconocer el plato con una foto. Todavía no está listo: por ahora es una muestra')), pill('Más adelante')));
}

const KINDS = {
  steps: ['steps', 'Pasos', 'día', 'días'], sleep: ['sleep', 'Sueño', 'noche', 'noches'], stages: ['sleep', 'Etapas del sueño', 'noche', 'noches'],
  workout: ['move', 'Ejercicios', 'ejercicio', 'ejercicios'], heart: ['move', 'Pulsaciones al entrenar', 'ejercicio', 'ejercicios'], distance: ['caminata', 'Distancia', 'ejercicio', 'ejercicios'], route: ['target', 'Recorrido', 'ejercicio', 'ejercicios'],
  weight: ['weight', 'Peso', 'pesaje', 'pesajes'], fat: ['weight', 'Grasa', 'pesaje', 'pesajes'], bone: ['weight', 'Hueso', 'pesaje', 'pesajes'],
};

async function leave() {
  const sure = await openSheet('¿Dejar de usar Health Connect?', (close) => el('div', { class: 'stack' }, el('p', {}, 'Se borra de LP Pomfrey lo que se leyó de ahí. En Health Connect no se borra nada, y lo que cargaste a mano queda.'),
    el('button', { type: 'button', class: 'button danger', onclick: () => close(true) }, 'Dejar de usar'), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Cancelar')));
  if (!sure) return;
  disconnectHealth();
  await back();
  toast('Health Connect desconectado');
}

/** Cuándo se leyó, de Health Connect o de Garmin. */
export function readAgo({ reading, at }) {
  const minutes = at && Math.floor((Date.now() - at) / 60000);
  return reading ? 'Leyendo tus datos…' : at == null ? 'Todavía no se leyó nada' : minutes < 1 ? 'Leído recién' : minutes < 60 ? `Leído hace ${minutes} min` : `Leído hace ${plural(Math.floor(minutes / 60), 'hora', 'horas')}`;
}

function connected() {
  const today = store.today();
  const list = arrivals(health.days);
  const { status } = health;
  const noneGranted = status?.state === 'available' && !status.granted.length;
  return [
    el('div', { class: 'card row-card' }, icon('check'), el('span', { class: 'grow', role: 'status' }, el('strong', {}, noneGranted ? 'Sin permisos' : 'Conectado'), el('span', {}, readAgo(health)))),
    health.problem && el('p', { class: 'banner low' }, health.problem),
    (noneGranted || (status && status.granted.length < 12)) && el('div', { class: 'card pad stack' }, el('p', {}, noneGranted ? 'Health Connect ya no deja leer tus datos.' : 'Hay permisos sin dar: puede faltar algo de lo que ves.'), el('button', { type: 'button', class: 'button strong', onclick: connect }, 'Dar permisos')),
    status?.granted.length > 0 && !status.history && el('p', { class: 'hint' }, 'Sin el permiso de datos anteriores, Health Connect solo da lo de los últimos 30 días antes de conectar.'),
    el('h2', {}, 'Qué llega'),
    el('div', { class: 'card list' }, list.map(({ kind, count, last, apps }) => {
      const [name, title, one, many] = KINDS[kind];
      return el('div', { class: 'list-row' }, icon(name), el('span', { class: 'grow' }, el('strong', {}, title), el('span', {}, count ? `${plural(count, one, many)}. Lo último: ${relativeDay(last, today).toLowerCase()}` : health.reading ? 'Buscando…' : 'No llegó nada'), apps.length > 0 && el('span', {}, `De ${joinWords(apps.map(appName))}`)), count ? el('span', { class: 'text-ok' }, icon('check', 20)) : null);
    })),
    el('p', { class: 'hint' }, 'Si un dato llega de dos apps, se cuenta una sola vez y gana el que trae más detalle. En los pasos lo decide Health Connect, según el orden de apps que tengas ahí.'),
    el('div', { class: 'two' }, el('button', { type: 'button', class: 'button', disabled: health.reading, onclick: () => syncHealth({ now: true }) }, 'Leer ahora'), el('button', { type: 'button', class: 'button', onclick: () => openHealthSettings().catch(fail) }, 'Ver permisos')),
    el('button', { type: 'button', class: 'button danger', onclick: leave }, 'Dejar de usar'),
  ];
}

function invite() {
  const state = health.status?.state;
  if (!health.possible) return el('p', { class: 'hint' }, 'Se conecta desde la app instalada en el celular.');
  if (state === 'unavailable') return el('p', { class: 'banner low' }, 'Este celular no tiene Health Connect.');
  if (state === 'update') return el('p', { class: 'banner low' }, 'Hay que instalar o actualizar Health Connect desde Google Play.');
  return [
    el('section', { class: 'card pad stack' }, el('p', {}, 'Health Connect junta en tu celular lo que anotan el reloj, la balanza y otras apps. LP Pomfrey solo lee: nunca cambia ni borra nada.'),
      el('p', {}, 'Android te va a preguntar qué permitir. Con "Permitir todo" ves todo; si das solo una parte, el resto queda sin datos.'),
      el('button', { type: 'button', class: 'button primary large', onclick: connect }, 'Conectar')),
    el('p', { class: 'hint' }, 'Para que lleguen los datos del reloj, Garmin Connect tiene que tener activado Health Connect en sus ajustes.'),
  ];
}

health.subscribe(() => { if (['sources', 'settings', 'today'].includes(currentView()?.view) && !sheetOpen()) render(); });

export const sources = { draw: () => el('div', { class: 'stack' }, pageHead('Health Connect'), health.connected ? connected() : invite()) };
