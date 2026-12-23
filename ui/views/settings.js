// Ajustes: tus datos, de dónde salen los datos, los momentos de prueba y la versión.
import { store } from '../app-store.js';
import { back, el, home, icon, openSheet, pageHead, toast } from '../dom.js';
import { SCENES } from '../demo.js';
import { ACTIVITY, dec } from '../health.js';
import { profileSheet } from './goals.js';
import { versionSection } from '../update-ui.js';
import { playSplash } from '../splash.js';
import { session, setTestMode, signOut } from '../auth.js';
import { initials } from '../session.js';
import { googleButton } from './login.js';

const source = (name, title, text) => el('div', { class: 'list-row' }, icon(name), el('span', { class: 'grow' }, el('strong', {}, title), el('span', {}, text)), el('span', { class: 'pill' }, 'Sin conectar'));

async function leave() {
  const sure = await openSheet('¿Cerrar sesión?', (close) => el('div', { class: 'stack' }, el('p', {}, 'Lo que cargaste queda guardado en este celular y lo volvés a ver al entrar con la misma cuenta.'),
    el('button', { type: 'button', class: 'button primary', onclick: () => close(true) }, 'Cerrar sesión'), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Cancelar')));
  if (!sure) return;
  try {
    await signOut();
  } catch (error) {
    toast(`No se pudo cerrar la sesión: ${error.message}`);
  }
}

/** Quién entró, o cómo pasar de los datos de prueba a la cuenta. */
function account() {
  const { mode, user, canLogin } = session;
  if (!canLogin) return null;
  const who = user && el('div', { class: 'list-row' }, el('span', { class: 'avatar', 'aria-hidden': 'true' }, initials(user.name)), el('span', { class: 'grow' }, el('strong', {}, user.name), el('span', {}, user.email)));
  if (mode === 'account') return [el('div', { class: 'card list' }, who), el('div', { class: 'two' }, el('button', { type: 'button', class: 'button', onclick: () => setTestMode(true) }, 'Ver datos de prueba'), el('button', { type: 'button', class: 'button', onclick: leave }, 'Cerrar sesión'))];
  return el('section', { class: 'card pad stack' }, el('div', {}, el('strong', {}, 'Estás en modo de prueba'), el('p', { class: 'sub' }, 'Estos datos son inventados y no se mezclan con los de tu cuenta.')),
    user ? el('button', { type: 'button', class: 'button primary large', onclick: () => setTestMode(false) }, 'Volver a mi cuenta') : googleButton());
}

async function reset() {
  const sure = await openSheet('¿Volver a empezar?', (close) => el('div', { class: 'stack' }, el('p', {}, 'Se borra lo que cargaste a mano, tus objetivos y tus datos en este dispositivo.', store.demo && ' Los datos de prueba vuelven a como estaban.'),
    el('button', { type: 'button', class: 'button danger', onclick: () => close(true) }, 'Borrar y empezar de nuevo'), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Cancelar')));
  if (sure) toast('Todo como al principio', store.reset());
}

export const settings = {
  draw(params, { onLeave }) {
    const { profile, scene } = store.state;
    return el('div', { class: 'stack' }, pageHead('Ajustes'), account(),
      el('button', { type: 'button', class: 'card row-card', onclick: profileSheet }, icon('target'), el('span', { class: 'grow' }, el('strong', {}, 'Tus datos'), el('span', {}, store.hasProfile ? `${profile.age} años, ${dec(profile.height / 100, 2)} m, actividad ${ACTIVITY[profile.activity].name.toLowerCase()}` : 'Edad, altura y cuánto te movés')), icon('next', 20)),
      el('h2', {}, 'De dónde salen los datos'),
      el('div', { class: 'card list' }, source('today', 'Reloj Garmin', 'Pasos, sueño y ejercicios'), source('weight', 'Balanza', 'Peso y composición'), source('camera', 'Fotos de comida', 'Reconocer qué hay en el plato')),
      el('p', { class: 'hint' }, store.demo ? 'Todo lo que ves es inventado, para probar la app. Lo que cargás queda solo en este dispositivo.' : 'Todavía no hay nada conectado: ves solo lo que cargás a mano, y queda en este dispositivo.'),
      store.demo && [el('h2', {}, 'Probar otro momento'),
      el('div', { class: 'card list' }, Object.entries(SCENES).map(([id, s]) => el('button', { type: 'button', class: 'list-row', 'aria-pressed': String(id === scene), onclick: async () => { store.setScene(id); await home(); window.scrollTo(0, 0); toast(`${s.name}: ${s.hint.charAt(0).toLowerCase()}${s.hint.slice(1)}`); } },
        el('span', { class: 'grow' }, el('strong', {}, s.name), el('span', {}, s.hint)), id === scene && el('span', { class: 'text-accent' }, icon('check', 22)))))],
      el('div', { class: 'two' }, el('button', { type: 'button', class: 'button', onclick: async () => { await back(); playSplash(); } }, 'Ver la apertura'), el('button', { type: 'button', class: 'button', onclick: reset }, 'Volver a empezar')),
      versionSection(onLeave),
      el('p', { class: 'hint' }, 'LP Pomfrey no es un producto médico: muestra tus datos y guías generales, no diagnostica.'));
  },
};
