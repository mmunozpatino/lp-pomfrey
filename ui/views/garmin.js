// Ajustes > Garmin Connect: cada persona crea su clave en Garmin, la pega acá, y ve qué llega.
import { store } from '../app-store.js';
import { back, currentView, el, field, icon, openSheet, pageHead, render, sheetOpen, toast } from '../dom.js';
import { connectGarmin, disconnectGarmin, garmin, openKeyPage, syncGarmin } from '../garmin-sync.js';
import { garminArrivals } from '../garmin.js';
import { plural, relativeDay } from '../health.js';
import { readAgo } from './sources.js';

const PAGE = 'connect.garmin.com/app/settings/personalApiToken';
export const step = (n, title, ...text) => el('li', {}, el('b', { class: 'step-number', 'aria-hidden': 'true' }, String(n)), el('div', { class: 'grow' }, el('strong', {}, title), text));

/** Los pasos y dónde pegar la clave. */
function keyForm(action = 'Conectar', done = render) {
  const input = el('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', required: true });
  const error = el('p', { class: 'hint text-out', role: 'alert' });
  const button = el('button', { class: 'button primary large' }, action);
  return [
    el('ol', { class: 'card pad guide' },
      step(1, 'Entrá a la página de Garmin', el('p', {}, 'Se abre en el navegador y pide tu cuenta de Garmin Connect.'),
        el('button', { type: 'button', class: 'button strong', onclick: () => openKeyPage().catch((e) => toast(e.message)) }, 'Abrir la página'), el('p', { class: 'hint' }, `También podés entrar desde una computadora: ${PAGE}`)),
      step(2, 'Creá la clave', el('p', {}, 'Tocá "Create Key", leé las condiciones de Garmin y elegí cuánto dura. Con un año la renovás menos.')),
      step(3, 'Copiala y pegala acá', el('p', {}, 'Garmin la muestra una sola vez.'))),
    el('form', { class: 'stack', onsubmit: async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      error.textContent = '';
      button.disabled = true;
      button.textContent = 'Probando la clave…';
      try {
        await connectGarmin(input.value.trim());
        input.value = '';
        toast('Garmin conectado');
        if (currentView().view === 'garmin') done();
      } catch (e) {
        error.textContent = e.code === 'key' ? 'Garmin no aceptó esa clave. Fijate que esté entera, sin espacios, y que no haya vencido.' : e.message;
      }
      button.disabled = false;
      button.textContent = action;
    } }, field('Tu clave de Garmin', input), error, button),
    el('p', { class: 'hint' }, 'La clave es como una contraseña: no se la pases a nadie. Queda cifrada en este celular y solo se usa para pedirle tus datos a Garmin.'),
  ];
}

const KINDS = {
  steps: ['steps', 'Pasos', 'día', 'días'], sleep: ['sleep', 'Sueño', 'noche', 'noches'], score: ['sleep', 'Puntaje del sueño', 'noche', 'noches'], workout: ['move', 'Ejercicios', 'ejercicio', 'ejercicios'],
  battery: ['spark', 'Body Battery', 'día', 'días'], stress: ['move', 'Estrés', 'día', 'días'], rest: ['move', 'Pulsaciones en reposo', 'día', 'días'], hrv: ['move', 'Variabilidad del pulso', 'noche', 'noches'],
  spo2: ['move', 'Oxígeno en sangre', 'día', 'días'], water: ['target', 'Agua', 'día', 'días'], weight: ['weight', 'Peso', 'pesaje', 'pesajes'],
};

async function changeKey() {
  await openSheet('Cambiar la clave', (close) => el('div', { class: 'stack' }, keyForm('Guardar la clave nueva', close)));
}
async function leave() {
  const sure = await openSheet('¿Dejar de usar Garmin?', (close) => el('div', { class: 'stack' }, el('p', {}, 'Se borran de LP Pomfrey la clave y lo que se leyó de Garmin. En Garmin Connect no se borra nada, y lo que cargaste a mano queda.'),
    el('button', { type: 'button', class: 'button danger', onclick: () => close(true) }, 'Dejar de usar'), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Cancelar')));
  if (!sure) return;
  try {
    await disconnectGarmin();
    await back();
    toast('Garmin desconectado');
  } catch (error) {
    toast(error.message);
  }
}

function connected() {
  const today = store.today();
  if (garmin.problem?.code === 'key') return [el('p', { class: 'banner low' }, garmin.problem.text), keyForm(), el('button', { type: 'button', class: 'button danger', onclick: leave }, 'Dejar de usar')];
  return [
    el('div', { class: 'card row-card' }, icon('check'), el('span', { class: 'grow', role: 'status' }, el('strong', {}, 'Conectado'), el('span', {}, readAgo(garmin)))),
    garmin.problem && el('p', { class: 'banner low' }, garmin.problem.text),
    el('h2', {}, 'Qué llega'),
    el('div', { class: 'card list' }, garminArrivals(garmin.days).map(({ kind, count, last }) => {
      const [name, title, one, many] = KINDS[kind];
      return el('div', { class: 'list-row' }, icon(name), el('span', { class: 'grow' }, el('strong', {}, title), el('span', {}, count ? `${plural(count, one, many)}. Lo último: ${relativeDay(last, today).toLowerCase()}` : garmin.reading ? 'Buscando…' : 'No llegó nada')), count ? el('span', { class: 'text-ok' }, icon('check', 20)) : null);
    })),
    el('p', { class: 'hint' }, 'Si también usás Health Connect, los datos se juntan: los pasos y los números de cada ejercicio son los de Garmin; las etapas del sueño y el recorrido, los de Health Connect.'),
    el('div', { class: 'two' }, el('button', { type: 'button', class: 'button', disabled: garmin.reading, onclick: () => syncGarmin({ now: true }) }, 'Leer ahora'), el('button', { type: 'button', class: 'button', onclick: changeKey }, 'Cambiar la clave')),
    el('button', { type: 'button', class: 'button danger', onclick: leave }, 'Dejar de usar'),
  ];
}

function invite() {
  if (!garmin.possible) return el('p', { class: 'hint' }, 'Se conecta desde la app instalada en el celular, con tu cuenta.');
  return [
    el('p', {}, 'Suma lo que Health Connect no trae: puntaje del sueño, Body Battery, estrés, pulsaciones en reposo y más. Garmin te da una clave para leer tus propios datos; LP Pomfrey no cambia nada en tu cuenta.'),
    keyForm(),
  ];
}

garmin.subscribe(() => { if (['garmin', 'settings', 'today'].includes(currentView()?.view) && !sheetOpen()) render(); });

export const garminView = { draw: () => el('div', { class: 'stack' }, pageHead('Garmin Connect'), garmin.connected ? connected() : invite()) };
