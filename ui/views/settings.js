// Ajustes: tus datos, de dónde salen los datos, los momentos de prueba y la versión.
import { store } from '../app-store.js';
import { $, back, el, home, icon, openSheet, pageHead, toast } from '../dom.js';
import { SCENES } from '../demo.js';
import { ACTIVITY, dec } from '../health.js';
import { profileSheet } from './goals.js';
import { versionSection } from '../update-ui.js';
import { playSplash } from '../splash.js';
import { session, setTestMode, signOut } from '../auth.js';
import { initials } from '../session.js';
import { googleButton } from './login.js';
import { sourcesList } from './sources.js';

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

/** Registrar comidas o no: vale enseguida y no borra nada. */
function foodSwitch() {
  const on = store.tracksFood;
  return el('button', { type: 'button', class: 'card row-card', role: 'switch', 'aria-checked': String(on), 'aria-label': 'Registrar comidas', 'aria-describedby': 'food-note', onclick: () => {
    try {
      store.setTracksFood(!on);
    } catch (error) {
      toast(error.message);
    }
    // La pantalla se volvió a dibujar: el foco sigue en el interruptor.
    $('[role="switch"]')?.focus({ preventScroll: true });
  } }, icon('kcal'), el('span', { class: 'grow' }, el('strong', {}, 'Registrar comidas'), el('span', { id: 'food-note' }, on ? 'Calorías, fotos y objetivo de comida' : 'Lo que ya cargaste queda guardado')), el('span', { class: 'switch', 'aria-hidden': 'true' }));
}

async function reset() {
  // Sin registrar comidas no se ven, pero esto también las borra: se avisa.
  const hiddenMeals = !store.tracksFood && Object.values(store.state.changes.meals).some(Boolean);
  const sure = await openSheet('¿Volver a empezar?', (close) => el('div', { class: 'stack' }, el('p', {}, `Se borra lo que cargaste a mano${hiddenMeals ? ' (también las comidas guardadas)' : ''}, tus objetivos, tus datos y cómo ordenaste Hoy en este dispositivo.`, store.demo && ' Los datos de prueba vuelven a como estaban.'),
    el('button', { type: 'button', class: 'button danger', onclick: () => close(true) }, 'Borrar y empezar de nuevo'), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Cancelar')));
  if (sure) toast('Todo como al principio', store.reset());
}

export const settings = {
  draw(params, { onLeave }) {
    const { profile, scene } = store.state;
    return el('div', { class: 'stack' }, pageHead('Ajustes'), account(),
      el('button', { type: 'button', class: 'card row-card', onclick: profileSheet }, icon('target'), el('span', { class: 'grow' }, el('strong', {}, 'Tus datos'), el('span', {}, store.hasProfile ? `${profile.age} años, ${dec(profile.height / 100, 2)} m, actividad ${ACTIVITY[profile.activity].name.toLowerCase()}` : 'Edad, altura y cuánto te movés')), icon('next', 20)),
      foodSwitch(),
      el('h2', {}, 'De dónde salen los datos'),
      sourcesList(),
      el('p', { class: 'hint' }, store.demo ? 'Todo lo que ves es inventado, para probar la app. Lo que cargás queda solo en este dispositivo.' : `Lo del reloj y la balanza se lee de ahí y se copia en este celular. Lo que cargás vos, como ${store.tracksFood ? 'las comidas' : 'un ejercicio o un peso'}, existe solo acá: si cambiás de celular o desinstalás la app, se pierde.`),
      store.demo && [el('h2', {}, 'Probar otro momento'),
      el('div', { class: 'card list' }, Object.entries(SCENES).map(([id, s]) => el('button', { type: 'button', class: 'list-row', 'aria-pressed': String(id === scene), onclick: async () => { store.setScene(id); await home(); window.scrollTo(0, 0); toast(`${s.name}: ${s.hint.charAt(0).toLowerCase()}${s.hint.slice(1)}`); } },
        el('span', { class: 'grow' }, el('strong', {}, s.name), el('span', {}, s.hint)), id === scene && el('span', { class: 'text-accent' }, icon('check', 22)))))],
      el('div', { class: 'two' }, el('button', { type: 'button', class: 'button', onclick: async () => { await back(); playSplash(); } }, 'Ver la apertura'), el('button', { type: 'button', class: 'button', onclick: reset }, 'Volver a empezar')),
      versionSection(onLeave),
      el('p', { class: 'hint' }, 'LP Pomfrey no es un producto médico: muestra tus datos y guías generales, no diagnostica.'));
  },
};
