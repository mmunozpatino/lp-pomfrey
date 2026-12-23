// Ajustes: tus datos, de dónde salen los datos, los momentos de prueba y la versión.
import { store } from '../app-store.js';
import { back, el, home, icon, openSheet, pageHead, toast } from '../dom.js';
import { SCENES } from '../demo.js';
import { ACTIVITY, dec } from '../health.js';
import { profileSheet } from './goals.js';
import { versionSection } from '../update-ui.js';
import { playSplash } from '../splash.js';

const source = (name, title, text) => el('div', { class: 'list-row' }, icon(name), el('span', { class: 'grow' }, el('strong', {}, title), el('span', {}, text)), el('span', { class: 'pill' }, 'Sin conectar'));

async function reset() {
  const sure = await openSheet('¿Volver a empezar?', (close) => el('div', { class: 'stack' }, el('p', {}, 'Se borra lo que cargaste a mano, tus objetivos y tus datos en este dispositivo. Los datos de prueba vuelven a como estaban.'),
    el('button', { type: 'button', class: 'button danger', onclick: () => close(true) }, 'Borrar y empezar de nuevo'), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Cancelar')));
  if (sure) toast('Todo como al principio', store.reset());
}

export const settings = {
  draw(params, { onLeave }) {
    const { profile, scene } = store.state;
    return el('div', { class: 'stack' }, pageHead('Ajustes'),
      el('button', { type: 'button', class: 'card row-card', onclick: profileSheet }, icon('target'), el('span', { class: 'grow' }, el('strong', {}, 'Tus datos'), el('span', {}, `${profile.age} años, ${dec(profile.height / 100, 2)} m, actividad ${ACTIVITY[profile.activity].name.toLowerCase()}`)), icon('next', 20)),
      el('h2', {}, 'De dónde salen los datos'),
      el('div', { class: 'card list' }, source('today', 'Reloj Garmin', 'Pasos, sueño y ejercicios'), source('weight', 'Balanza', 'Peso y composición'), source('camera', 'Fotos de comida', 'Reconocer qué hay en el plato')),
      el('p', { class: 'hint' }, 'Por ahora todo lo que ves es inventado, para probar la app. Lo que cargás queda solo en este dispositivo.'),
      el('h2', {}, 'Probar otro momento'),
      el('div', { class: 'card list' }, Object.entries(SCENES).map(([id, s]) => el('button', { type: 'button', class: 'list-row', 'aria-pressed': String(id === scene), onclick: async () => { store.setScene(id); await home(); window.scrollTo(0, 0); toast(`${s.name}: ${s.hint.charAt(0).toLowerCase()}${s.hint.slice(1)}`); } },
        el('span', { class: 'grow' }, el('strong', {}, s.name), el('span', {}, s.hint)), id === scene && el('span', { class: 'text-accent' }, icon('check', 22))))),
      el('div', { class: 'two' }, el('button', { type: 'button', class: 'button', onclick: async () => { await back(); playSplash(); } }, 'Ver la apertura'), el('button', { type: 'button', class: 'button', onclick: reset }, 'Volver a empezar')),
      versionSection(onLeave),
      el('p', { class: 'hint' }, 'LP Pomfrey no es un producto médico: muestra tus datos y guías generales, no diagnostica.'));
  },
};
